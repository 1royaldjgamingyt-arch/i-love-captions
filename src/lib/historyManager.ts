/**
 * Pure, deterministic Undo/Redo history engine for CaptionFlow.
 *
 * Guarantees:
 * - Deep structural equality checks prevent storing unnecessary duplicate states.
 * - Supports labeled history entries for clear tooltips and user feedback.
 * - Supports rapid-typing / slider coalescing via `groupKey` + time window, plus explicit drag batches.
 * - Enforces a configurable maximum history size (`maxHistory`) to bound memory cleanly.
 * - Never stores binary media blobs, File handles, or playback streams—only lightweight serializable editor docs.
 */

export interface HistoryEntry<T> {
  state: T;
  label: string;
  timestamp: number;
  groupKey?: string;
}

export interface HistoryStackState<T> {
  past: HistoryEntry<T>[];
  present: HistoryEntry<T>;
  future: HistoryEntry<T>[];
  maxHistory: number;
}

export interface HistoryCommitOptions {
  label?: string;
  /** Optional coalescing key (e.g. "edit-text:seg_1"). Consecutive commits with the same key within coalesceMs merge into one undo step. */
  groupKey?: string;
  /** Coalescing window in ms for matching groupKey (default 750ms). Set 0 to disable coalescing. */
  coalesceMs?: number;
  /** Timestamp override (primarily for deterministic unit testing). */
  now?: number;
}

export interface HistoryStepResult<T> {
  next: HistoryStackState<T>;
  changed: boolean;
  /** Label of the action that was undone or redone. */
  actionLabel?: string;
}

export const DEFAULT_MAX_HISTORY = 100;
export const DEFAULT_COALESCE_MS = 750;

/**
 * Fast, cycle-safe deep structural equality for plain JSON-compatible editor state objects.
 * Relies on reference equality (`Object.is`) fast-paths so structurally shared subtrees
 * (e.g., unchanged 500-segment arrays during a font color change) short-circuit in O(1).
 */
export function areStatesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }

  const aIsArray = Array.isArray(a);
  const bIsArray = Array.isArray(b);
  if (aIsArray !== bIsArray) return false;

  if (aIsArray && bIsArray) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!areStatesEqual(a[i], b[i])) return false;
    }
    return true;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);

  // Count only defined keys so `{ foo: undefined }` matches `{}` cleanly
  let definedA = 0;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (objA[k] !== undefined) {
      definedA++;
      if (!areStatesEqual(objA[k], objB[k])) return false;
    }
  }

  let definedB = 0;
  for (let i = 0; i < keysB.length; i++) {
    if (objB[keysB[i]] !== undefined) {
      definedB++;
    }
  }

  return definedA === definedB;
}

function clampMaxHistory(limit?: number): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return DEFAULT_MAX_HISTORY;
  return Math.max(5, Math.min(500, Math.floor(limit)));
}

export function createHistoryStack<T>(
  initialState: T,
  maxHistory = DEFAULT_MAX_HISTORY
): HistoryStackState<T> {
  return {
    past: [],
    present: {
      state: initialState,
      label: 'Initial state',
      timestamp: Date.now(),
    },
    future: [],
    maxHistory: clampMaxHistory(maxHistory),
  };
}

/**
 * Commits a new discrete state into the history stack.
 * - No-op if `nextState` is structurally identical to `present.state`.
 * - Coalesces rapid consecutive edits sharing the same `groupKey` within `coalesceMs`.
 * - Clears the `future` (redo) branch whenever a new edit is committed after an undo.
 * - Enforces `maxHistory` by dropping the oldest entry when full.
 */
export function commitHistoryState<T>(
  stack: HistoryStackState<T>,
  nextState: T,
  options?: HistoryCommitOptions
): HistoryStackState<T> {
  if (areStatesEqual(nextState, stack.present.state)) {
    return stack;
  }

  const now = options?.now ?? Date.now();
  const label = options?.label?.trim() || 'Edit';
  const groupKey = options?.groupKey;
  const coalesceMs = options?.coalesceMs ?? DEFAULT_COALESCE_MS;

  // Coalesce rapid consecutive edits with identical groupKey (e.g., fast typing or nudging)
  if (
    groupKey &&
    coalesceMs > 0 &&
    stack.present.groupKey === groupKey &&
    stack.past.length > 0 &&
    now - stack.present.timestamp <= coalesceMs
  ) {
    const preGroupOrigin = stack.past[stack.past.length - 1];
    // If user typed something and backspaced all the way back to the pre-typing state, drop the no-op step!
    if (areStatesEqual(nextState, preGroupOrigin.state)) {
      return {
        ...stack,
        past: stack.past.slice(0, -1),
        present: preGroupOrigin,
        future: [],
      };
    }

    return {
      ...stack,
      present: {
        state: nextState,
        label,
        timestamp: now,
        groupKey,
      },
      future: [],
    };
  }

  const limit = stack.maxHistory;
  const nextPast =
    stack.past.length >= limit
      ? [...stack.past.slice(stack.past.length - limit + 1), stack.present]
      : [...stack.past, stack.present];

  return {
    ...stack,
    past: nextPast,
    present: {
      state: nextState,
      label,
      timestamp: now,
      groupKey,
    },
    future: [],
  };
}

/**
 * Updates `present.state` without pushing to `past` (used during 60fps drags, timeline resizing, or live streaming).
 */
export function setTransientHistoryState<T>(
  stack: HistoryStackState<T>,
  nextState: T
): HistoryStackState<T> {
  if (Object.is(nextState, stack.present.state)) {
    return stack;
  }
  return {
    ...stack,
    present: {
      ...stack.present,
      state: nextState,
    },
  };
}

/**
 * Finalizes an interactive batch (e.g., pointer drag or debounced typing/slider session).
 * Pushes the captured `originEntry` into `past` ONLY if the resulting `present.state`
 * actually differs from `originEntry.state`.
 */
export function finalizeHistoryBatch<T>(
  stack: HistoryStackState<T>,
  originEntry: HistoryEntry<T>,
  label = 'Edit',
  groupKey?: string,
  now = Date.now()
): HistoryStackState<T> {
  if (areStatesEqual(originEntry.state, stack.present.state)) {
    // Restore original metadata cleanly without polluting history
    return {
      ...stack,
      present: originEntry,
    };
  }

  const limit = stack.maxHistory;
  const nextPast =
    stack.past.length >= limit
      ? [...stack.past.slice(stack.past.length - limit + 1), originEntry]
      : [...stack.past, originEntry];

  return {
    ...stack,
    past: nextPast,
    present: {
      state: stack.present.state,
      label: label.trim() || 'Edit',
      timestamp: now,
      groupKey,
    },
    future: [],
  };
}

/**
 * Steps backward one action in history.
 */
export function stepUndoHistory<T>(stack: HistoryStackState<T>): HistoryStepResult<T> {
  if (stack.past.length === 0) {
    return { next: stack, changed: false };
  }

  const previous = stack.past[stack.past.length - 1];
  const undoneActionLabel = stack.present.label;
  const limit = stack.maxHistory;

  return {
    changed: true,
    actionLabel: undoneActionLabel,
    next: {
      ...stack,
      past: stack.past.slice(0, -1),
      present: previous,
      future: [stack.present, ...stack.future.slice(0, limit - 1)],
    },
  };
}

/**
 * Steps forward one action in history.
 */
export function stepRedoHistory<T>(stack: HistoryStackState<T>): HistoryStepResult<T> {
  if (stack.future.length === 0) {
    return { next: stack, changed: false };
  }

  const nextEntry = stack.future[0];
  const redoneActionLabel = nextEntry.label;
  const limit = stack.maxHistory;

  return {
    changed: true,
    actionLabel: redoneActionLabel,
    next: {
      ...stack,
      past:
        stack.past.length >= limit
          ? [...stack.past.slice(stack.past.length - limit + 1), stack.present]
          : [...stack.past, stack.present],
      present: nextEntry,
      future: stack.future.slice(1),
    },
  };
}

/**
 * Replaces the active state and clears undo/redo stacks (used when opening/creating/resetting a project).
 */
export function resetHistoryStack<T>(
  stack: HistoryStackState<T>,
  nextState: T,
  maxHistory?: number
): HistoryStackState<T> {
  return {
    past: [],
    present: {
      state: nextState,
      label: 'Initial state',
      timestamp: Date.now(),
    },
    future: [],
    maxHistory: maxHistory !== undefined ? clampMaxHistory(maxHistory) : stack.maxHistory,
  };
}

/**
 * Detects whether the current device uses macOS keyboard conventions (Cmd vs Ctrl).
 */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}
