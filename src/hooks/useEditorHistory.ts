import { useCallback, useRef, useState } from 'react';
import {
  commitHistoryState,
  createHistoryStack,
  DEFAULT_MAX_HISTORY,
  finalizeHistoryBatch,
  HistoryCommitOptions,
  HistoryEntry,
  HistoryStackState,
  resetHistoryStack,
  setTransientHistoryState,
  stepRedoHistory,
  stepUndoHistory,
} from '../lib/historyManager';

export interface UseEditorHistoryOptions {
  /** Maximum number of undo/redo steps retained in memory (default 100). */
  maxHistory?: number;
}

export interface EditorHistoryApi<T> {
  state: T;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  /** Label of the action that will be undone on the next Undo call. */
  nextUndoLabel: string | null;
  /** Label of the action that will be redone on the next Redo call. */
  nextRedoLabel: string | null;
  maxHistory: number;
  /** Commits a new discrete state into undo history (clears redo stack, skips duplicates). */
  commit: (updater: T | ((prev: T) => T), options?: HistoryCommitOptions) => void;
  /** Updates present state WITHOUT pushing to undo history (ideal for 60fps drag/resize). */
  setTransient: (updater: T | ((prev: T) => T)) => void;
  /** Captures the current state once before a drag/resize/typing session so the gesture is 1 undo step. */
  beginBatch: (label?: string, groupKey?: string) => void;
  /** Finalizes a batch session; pushes the pre-batch snapshot only if state actually changed. */
  endBatch: (labelOverride?: string) => void;
  /** Cancels an active batch marker without committing (used when reverting or resetting). */
  cancelBatch: () => void;
  /** Replaces state & clears history (used when restoring a saved project or starting a new project). */
  reset: (nextPresent: T) => void;
  /** Undoes the latest step and returns the undone action label (or null if nothing to undo). */
  undo: () => string | null;
  /** Redoes the next step and returns the redone action label (or null if nothing to redo). */
  redo: () => string | null;
}

interface ActiveBatch<T> {
  origin: HistoryEntry<T>;
  label: string;
  groupKey?: string;
}

export function useEditorHistory<T>(
  initialPresent: T | (() => T),
  options?: UseEditorHistoryOptions
): EditorHistoryApi<T> {
  const configuredMax = options?.maxHistory ?? DEFAULT_MAX_HISTORY;

  const [stack, setStack] = useState<HistoryStackState<T>>(() =>
    createHistoryStack(
      typeof initialPresent === 'function' ? (initialPresent as () => T)() : initialPresent,
      configuredMax
    )
  );

  // Keep synchronous ref mirror so rapid consecutive undo/redo/batch flushes never read stale closures
  const stackRef = useRef<HistoryStackState<T>>(stack);
  stackRef.current = stack;

  const batchRef = useRef<ActiveBatch<T> | null>(null);

  const commit = useCallback((updater: T | ((prev: T) => T), commitOptions?: HistoryCommitOptions) => {
    setStack((prev) => {
      const nextState =
        typeof updater === 'function' ? (updater as (p: T) => T)(prev.present.state) : updater;
      const next = commitHistoryState(prev, nextState, commitOptions);
      stackRef.current = next;
      return next;
    });
  }, []);

  const setTransient = useCallback((updater: T | ((prev: T) => T)) => {
    setStack((prev) => {
      const nextState =
        typeof updater === 'function' ? (updater as (p: T) => T)(prev.present.state) : updater;
      const next = setTransientHistoryState(prev, nextState);
      stackRef.current = next;
      return next;
    });
  }, []);

  const beginBatch = useCallback((label = 'Edit', groupKey?: string) => {
    if (batchRef.current === null) {
      batchRef.current = {
        origin: stackRef.current.present,
        label,
        groupKey,
      };
    } else if (label) {
      batchRef.current.label = label;
    }
  }, []);

  const endBatch = useCallback((labelOverride?: string) => {
    const activeBatch = batchRef.current;
    batchRef.current = null;
    if (!activeBatch) return;

    setStack((prev) => {
      const next = finalizeHistoryBatch(
        prev,
        activeBatch.origin,
        labelOverride || activeBatch.label,
        activeBatch.groupKey
      );
      stackRef.current = next;
      return next;
    });
  }, []);

  const cancelBatch = useCallback(() => {
    batchRef.current = null;
  }, []);

  const reset = useCallback(
    (nextPresent: T) => {
      batchRef.current = null;
      setStack((prev) => {
        const next = resetHistoryStack(prev, nextPresent, configuredMax);
        stackRef.current = next;
        return next;
      });
    },
    [configuredMax]
  );

  const undo = useCallback((): string | null => {
    let working = stackRef.current;
    // If an interactive batch (e.g., debounced typing or drag) was active, finalize it cleanly first
    if (batchRef.current) {
      const activeBatch = batchRef.current;
      batchRef.current = null;
      working = finalizeHistoryBatch(
        working,
        activeBatch.origin,
        activeBatch.label,
        activeBatch.groupKey
      );
    }

    const res = stepUndoHistory(working);
    if (!res.changed) {
      if (working !== stackRef.current) {
        stackRef.current = working;
        setStack(working);
      }
      return null;
    }

    stackRef.current = res.next;
    setStack(res.next);
    return res.actionLabel ?? 'Edit';
  }, []);

  const redo = useCallback((): string | null => {
    if (batchRef.current) {
      const activeBatch = batchRef.current;
      batchRef.current = null;
      const finalized = finalizeHistoryBatch(
        stackRef.current,
        activeBatch.origin,
        activeBatch.label,
        activeBatch.groupKey
      );
      stackRef.current = finalized;
      setStack(finalized);
    }

    const res = stepRedoHistory(stackRef.current);
    if (!res.changed) return null;

    stackRef.current = res.next;
    setStack(res.next);
    return res.actionLabel ?? 'Edit';
  }, []);

  return {
    state: stack.present.state,
    canUndo: stack.past.length > 0,
    canRedo: stack.future.length > 0,
    undoCount: stack.past.length,
    redoCount: stack.future.length,
    nextUndoLabel: stack.past.length > 0 ? stack.present.label : null,
    nextRedoLabel: stack.future.length > 0 ? stack.future[0].label : null,
    maxHistory: stack.maxHistory,
    commit,
    setTransient,
    beginBatch,
    endBatch,
    cancelBatch,
    reset,
    undo,
    redo,
  };
}
