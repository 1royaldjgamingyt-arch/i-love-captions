import { isApplePlatform } from './historyManager';

export type ShortcutCategory = 'playback' | 'editing' | 'timeline' | 'workspace';

export type ShortcutActionId =
  // Playback
  | 'playPause'
  | 'seekBack1s'
  | 'seekForward1s'
  | 'seekBack5s'
  | 'seekForward5s'
  | 'goToStart'
  | 'goToEnd'
  | 'prevFrame'
  | 'nextFrame'
  // Caption Editing
  | 'undo'
  | 'redo'
  | 'deleteCaption'
  | 'editCaption'
  | 'cancelEdit'
  | 'duplicateCaption'
  | 'selectAllCaptions'
  | 'splitCaption'
  | 'mergeCaption'
  // Timeline
  | 'zoomIn'
  | 'zoomOut'
  | 'selectPrevCaption'
  | 'selectNextCaption'
  | 'nudgeCaptionEarlier'
  | 'nudgeCaptionLater'
  // Workspace
  | 'saveProject'
  | 'openShortcutHelp';

export interface KeyBinding {
  /** Canonical normalized key code/name: e.g. 'Space', 'ArrowLeft', 'KeyZ', 'Delete', 'Equal', 'Minus', 'Home', 'End' */
  key: string;
  /** Primary platform modifier: Ctrl on Windows/Linux, Command (⌘) on macOS */
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export interface ShortcutDefinition {
  id: ShortcutActionId;
  category: ShortcutCategory;
  label: string;
  description: string;
  defaultBinding: KeyBinding;
  /** Optional alternate bindings accepted ONLY when the action is still on its default binding */
  defaultAlternates?: KeyBinding[];
  /** Whether the user can rebind this shortcut in the Keyboard Shortcuts settings panel */
  customizable: boolean;
  /** Contextual scope hint displayed in the help dialog */
  scopeNote?: string;
  /** True when the shortcut only runs while the timeline workspace has focus */
  requiresTimelineFocus?: boolean;
  /** True when the shortcut works even while editing text (e.g., Ctrl+S, Escape) */
  allowInTextInput?: boolean;
  /** True when the shortcut can trigger even before a video is loaded */
  allowWithoutVideo?: boolean;
  /** True for desktop-oriented keyboard controls that are disabled by default on pure touch devices */
  desktopOnly?: boolean;
}

export interface StoredShortcutPreferences {
  version: 1;
  customBindings: Partial<Record<ShortcutActionId, KeyBinding>>;
  /** Allow desktop keyboard shortcuts on coarse-pointer touch devices (e.g., iPad/tablet with external keyboard) */
  enableOnTouchDevices: boolean;
}

export type ShortcutBindingMap = Record<ShortcutActionId, KeyBinding>;

export const SHORTCUT_STORAGE_KEY = 'captionflow:keyboard-shortcuts:v1';

export const SHORTCUT_CATEGORY_META: Record<
  ShortcutCategory,
  { label: string; description: string }
> = {
  playback: {
    label: 'Playback',
    description: 'Control video transport, seeking, and frame stepping.',
  },
  editing: {
    label: 'Caption Editing',
    description: 'Edit, duplicate, split, merge, delete, and undo caption changes.',
  },
  timeline: {
    label: 'Timeline',
    description: 'Zoom, navigate captions, and fine-tune timing on the timeline.',
  },
  workspace: {
    label: 'Workspace',
    description: 'Save projects locally and open keyboard shortcut reference.',
  },
};

export const SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  // 1. Playback Shortcuts
  {
    id: 'playPause',
    category: 'playback',
    label: 'Play / Pause',
    description: 'Toggle video playback at the current playhead position.',
    defaultBinding: { key: 'Space' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'seekBack1s',
    category: 'playback',
    label: 'Seek backward 1s',
    description: 'Move the video playhead backward by 1 second.',
    defaultBinding: { key: 'ArrowLeft' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'seekForward1s',
    category: 'playback',
    label: 'Seek forward 1s',
    description: 'Move the video playhead forward by 1 second.',
    defaultBinding: { key: 'ArrowRight' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'seekBack5s',
    category: 'playback',
    label: 'Seek backward 5s',
    description: 'Jump backward by 5 seconds in the video.',
    defaultBinding: { key: 'ArrowLeft', shift: true },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'seekForward5s',
    category: 'playback',
    label: 'Seek forward 5s',
    description: 'Jump forward by 5 seconds in the video.',
    defaultBinding: { key: 'ArrowRight', shift: true },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'goToStart',
    category: 'playback',
    label: 'Go to video start',
    description: 'Jump playhead directly to 0:00.',
    defaultBinding: { key: 'Home' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'goToEnd',
    category: 'playback',
    label: 'Go to video end',
    description: 'Jump playhead directly to the end of the video.',
    defaultBinding: { key: 'End' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'prevFrame',
    category: 'playback',
    label: 'Previous frame',
    description: 'Step backward by one video frame.',
    defaultBinding: { key: 'Comma' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'nextFrame',
    category: 'playback',
    label: 'Next frame',
    description: 'Step forward by one video frame.',
    defaultBinding: { key: 'Period' },
    customizable: true,
    desktopOnly: true,
  },

  // 2. Caption Editing Shortcuts
  {
    id: 'undo',
    category: 'editing',
    label: 'Undo',
    description: 'Revert the last caption, style, timeline, or audio edit.',
    defaultBinding: { key: 'KeyZ', mod: true },
    customizable: true,
    allowWithoutVideo: true,
    desktopOnly: false,
  },
  {
    id: 'redo',
    category: 'editing',
    label: 'Redo',
    description: 'Re-apply the most recently undone edit.',
    defaultBinding: { key: 'KeyZ', mod: true, shift: true },
    defaultAlternates: [{ key: 'KeyY', mod: true }],
    customizable: true,
    allowWithoutVideo: true,
    desktopOnly: false,
  },
  {
    id: 'deleteCaption',
    category: 'editing',
    label: 'Delete selected caption',
    description: 'Remove the currently selected caption block(s) on unlocked tracks.',
    defaultBinding: { key: 'Delete' },
    defaultAlternates: [{ key: 'Backspace' }],
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'editCaption',
    category: 'editing',
    label: 'Edit selected caption',
    description: 'Start editing text for the currently selected caption.',
    defaultBinding: { key: 'Enter' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'cancelEdit',
    category: 'editing',
    label: 'Cancel current editing',
    description: 'Exit caption text editing, close dialogs, or clear multi-selection.',
    defaultBinding: { key: 'Escape' },
    customizable: false,
    allowInTextInput: true,
    allowWithoutVideo: true,
    desktopOnly: false,
  },
  {
    id: 'duplicateCaption',
    category: 'editing',
    label: 'Duplicate selected caption',
    description: 'Create a copy of the selected caption in the next available slot.',
    defaultBinding: { key: 'KeyD', mod: true },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'selectAllCaptions',
    category: 'editing',
    label: 'Select all captions',
    description: 'Select every caption block on the timeline.',
    defaultBinding: { key: 'KeyA', mod: true },
    customizable: true,
    requiresTimelineFocus: true,
    scopeNote: 'Active when timeline has focus',
    desktopOnly: true,
  },
  {
    id: 'splitCaption',
    category: 'editing',
    label: 'Split selected caption',
    description: 'Split the selected caption into two segments at the playhead.',
    defaultBinding: { key: 'KeyS' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'mergeCaption',
    category: 'editing',
    label: 'Merge with next caption',
    description: 'Merge the selected caption with the next caption on the same track.',
    defaultBinding: { key: 'KeyM' },
    customizable: true,
    desktopOnly: true,
  },

  // 3. Timeline Shortcuts
  {
    id: 'zoomIn',
    category: 'timeline',
    label: 'Zoom in timeline',
    description: 'Increase timeline magnification around the playhead.',
    defaultBinding: { key: 'Equal' },
    defaultAlternates: [
      { key: 'Equal', shift: true },
      { key: 'NumpadAdd' },
    ],
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'zoomOut',
    category: 'timeline',
    label: 'Zoom out timeline',
    description: 'Decrease timeline magnification to view more of the video.',
    defaultBinding: { key: 'Minus' },
    defaultAlternates: [
      { key: 'Minus', shift: true },
      { key: 'NumpadSubtract' },
    ],
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'selectPrevCaption',
    category: 'timeline',
    label: 'Select previous caption',
    description: 'Select the previous caption in chronological order.',
    defaultBinding: { key: 'ArrowUp' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'selectNextCaption',
    category: 'timeline',
    label: 'Select next caption',
    description: 'Select the next caption in chronological order.',
    defaultBinding: { key: 'ArrowDown' },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'nudgeCaptionEarlier',
    category: 'timeline',
    label: 'Move caption earlier',
    description: 'Shift the selected caption 0.1s earlier on its track.',
    defaultBinding: { key: 'ArrowLeft', alt: true },
    customizable: true,
    desktopOnly: true,
  },
  {
    id: 'nudgeCaptionLater',
    category: 'timeline',
    label: 'Move caption later',
    description: 'Shift the selected caption 0.1s later on its track.',
    defaultBinding: { key: 'ArrowRight', alt: true },
    customizable: true,
    desktopOnly: true,
  },

  // 4. Workspace Shortcuts
  {
    id: 'saveProject',
    category: 'workspace',
    label: 'Save project',
    description: 'Save all project changes locally to your browser storage.',
    defaultBinding: { key: 'KeyS', mod: true },
    customizable: true,
    allowInTextInput: true,
    allowWithoutVideo: true,
    desktopOnly: false,
  },
  {
    id: 'openShortcutHelp',
    category: 'workspace',
    label: 'Keyboard shortcuts help',
    description: 'Open the searchable keyboard shortcuts guide and settings.',
    defaultBinding: { key: 'Slash', shift: true },
    customizable: true,
    allowWithoutVideo: true,
    desktopOnly: true,
  },
];

const DEFINITION_MAP: Record<ShortcutActionId, ShortcutDefinition> = SHORTCUT_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<ShortcutActionId, ShortcutDefinition>
);

export function getShortcutDefinition(id: ShortcutActionId): ShortcutDefinition {
  return DEFINITION_MAP[id];
}

export function getDefaultShortcutBindings(): ShortcutBindingMap {
  const map = {} as ShortcutBindingMap;
  for (const def of SHORTCUT_DEFINITIONS) {
    map[def.id] = { ...def.defaultBinding };
  }
  return map;
}

const MODIFIER_ONLY_KEYS = new Set([
  'Control',
  'Shift',
  'Alt',
  'Meta',
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'CapsLock',
  'NumLock',
  'ScrollLock',
]);

/**
 * Normalizes a DOM KeyboardEvent (or partial keyboard event in tests) into a canonical KeyBinding.
 * Returns null for bare modifier key presses.
 */
export function normalizeKeyboardEvent(e: {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}): KeyBinding | null {
  const rawKey = e.key || '';
  const rawCode = e.code || '';

  if (MODIFIER_ONLY_KEYS.has(rawKey) || MODIFIER_ONLY_KEYS.has(rawCode)) {
    return null;
  }

  let canonicalKey = '';

  if (rawCode === 'Space' || rawKey === ' ' || rawKey === 'Spacebar') {
    canonicalKey = 'Space';
  } else if (rawKey === 'ArrowLeft' || rawCode === 'ArrowLeft') {
    canonicalKey = 'ArrowLeft';
  } else if (rawKey === 'ArrowRight' || rawCode === 'ArrowRight') {
    canonicalKey = 'ArrowRight';
  } else if (rawKey === 'ArrowUp' || rawCode === 'ArrowUp') {
    canonicalKey = 'ArrowUp';
  } else if (rawKey === 'ArrowDown' || rawCode === 'ArrowDown') {
    canonicalKey = 'ArrowDown';
  } else if (rawKey === 'Home' || rawCode === 'Home') {
    canonicalKey = 'Home';
  } else if (rawKey === 'End' || rawCode === 'End') {
    canonicalKey = 'End';
  } else if (rawKey === 'PageUp' || rawCode === 'PageUp') {
    canonicalKey = 'PageUp';
  } else if (rawKey === 'PageDown' || rawCode === 'PageDown') {
    canonicalKey = 'PageDown';
  } else if (rawKey === 'Delete' || rawCode === 'Delete') {
    canonicalKey = 'Delete';
  } else if (rawKey === 'Backspace' || rawCode === 'Backspace') {
    canonicalKey = 'Backspace';
  } else if (rawKey === 'Enter' || rawCode === 'Enter' || rawCode === 'NumpadEnter') {
    canonicalKey = 'Enter';
  } else if (rawKey === 'Escape' || rawKey === 'Esc' || rawCode === 'Escape') {
    canonicalKey = 'Escape';
  } else if (rawKey === 'Tab' || rawCode === 'Tab') {
    canonicalKey = 'Tab';
  } else if (rawCode === 'NumpadAdd') {
    canonicalKey = 'NumpadAdd';
  } else if (rawCode === 'NumpadSubtract') {
    canonicalKey = 'NumpadSubtract';
  } else if (rawKey === '+' || rawKey === '=' || rawCode === 'Equal') {
    canonicalKey = 'Equal';
  } else if (rawKey === '-' || rawKey === '_' || rawCode === 'Minus') {
    canonicalKey = 'Minus';
  } else if (rawKey === ',' || rawKey === '<' || rawCode === 'Comma') {
    canonicalKey = 'Comma';
  } else if (rawKey === '.' || rawKey === '>' || rawCode === 'Period') {
    canonicalKey = 'Period';
  } else if (rawKey === '?' || rawKey === '/' || rawCode === 'Slash') {
    canonicalKey = 'Slash';
  } else if (rawKey === '[' || rawKey === '{' || rawCode === 'BracketLeft') {
    canonicalKey = 'BracketLeft';
  } else if (rawKey === ']' || rawKey === '}' || rawCode === 'BracketRight') {
    canonicalKey = 'BracketRight';
  } else if (rawKey === ';' || rawKey === ':' || rawCode === 'Semicolon') {
    canonicalKey = 'Semicolon';
  } else if (rawKey === "'" || rawKey === '"' || rawCode === 'Quote') {
    canonicalKey = 'Quote';
  } else if (/^Key[A-Z]$/.test(rawCode)) {
    canonicalKey = rawCode;
  } else if (/^[a-zA-Z]$/.test(rawKey)) {
    canonicalKey = `Key${rawKey.toUpperCase()}`;
  } else if (/^Digit[0-9]$/.test(rawCode)) {
    canonicalKey = rawCode;
  } else if (/^[0-9]$/.test(rawKey)) {
    canonicalKey = `Digit${rawKey}`;
  } else if (/^F([1-9]|1[0-2])$/.test(rawKey)) {
    canonicalKey = rawKey;
  } else if (/^F([1-9]|1[0-2])$/.test(rawCode)) {
    canonicalKey = rawCode;
  } else if (rawCode) {
    canonicalKey = rawCode;
  } else if (rawKey) {
    canonicalKey = rawKey;
  } else {
    return null;
  }

  const mod = Boolean(e.ctrlKey || e.metaKey);
  const shift = Boolean(e.shiftKey);
  const alt = Boolean(e.altKey);

  const binding: KeyBinding = { key: canonicalKey };
  if (mod) binding.mod = true;
  if (shift) binding.shift = true;
  if (alt) binding.alt = true;
  return binding;
}

export function sanitizeBinding(raw: unknown): KeyBinding | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.key !== 'string' || !obj.key.trim()) return null;
  const key = obj.key.trim();
  if (MODIFIER_ONLY_KEYS.has(key)) return null;
  const binding: KeyBinding = { key };
  if (obj.mod === true) binding.mod = true;
  if (obj.shift === true) binding.shift = true;
  if (obj.alt === true) binding.alt = true;
  return binding;
}

export function serializeBindingKey(binding: KeyBinding): string {
  return [
    binding.mod ? 'Mod' : '',
    binding.alt ? 'Alt' : '',
    binding.shift ? 'Shift' : '',
    binding.key,
  ]
    .filter(Boolean)
    .join('+');
}

export function areBindingsEqual(a: KeyBinding, b: KeyBinding): boolean {
  return (
    a.key === b.key &&
    Boolean(a.mod) === Boolean(b.mod) &&
    Boolean(a.shift) === Boolean(b.shift) &&
    Boolean(a.alt) === Boolean(b.alt)
  );
}

/**
 * Checks if a candidate custom shortcut collides with critical browser or accessibility keys.
 */
export function getReservedBindingReason(binding: KeyBinding): string | null {
  if (binding.key === 'Tab') {
    return 'Tab is reserved for keyboard accessibility navigation.';
  }
  if (binding.key === 'Escape' && !binding.mod && !binding.shift && !binding.alt) {
    return 'Escape is reserved to cancel editing and close dialogs.';
  }
  if (binding.key === 'F5' || binding.key === 'F11' || binding.key === 'F12') {
    return `${binding.key} is reserved by the browser.`;
  }
  if (binding.alt && binding.key === 'F4') {
    return 'Alt+F4 is reserved by the operating system.';
  }
  if (binding.mod && !binding.alt) {
    const blockedBrowserLetters: Record<string, string> = {
      KeyW: 'Closes the browser tab.',
      KeyT: 'Opens a new browser tab.',
      KeyN: 'Opens a new browser window.',
      KeyQ: 'Quits the browser application.',
      KeyR: 'Reloads the page.',
      KeyL: 'Focuses the browser address bar.',
      KeyP: 'Opens browser print dialog.',
      KeyH: 'Opens browser history.',
    };
    if (!binding.shift && blockedBrowserLetters[binding.key]) {
      return `Reserved browser shortcut: ${blockedBrowserLetters[binding.key]}`;
    }
    if (binding.shift && (binding.key === 'KeyN' || binding.key === 'KeyT' || binding.key === 'KeyW')) {
      return 'Reserved browser window/tab shortcut.';
    }
  }
  return null;
}

/**
 * Finds all actions in `bindings` that currently use the same key combination as `candidate`.
 */
export function findShortcutConflicts(
  bindings: ShortcutBindingMap,
  candidate: KeyBinding,
  excludeActionId?: ShortcutActionId
): ShortcutActionId[] {
  const conflicts: ShortcutActionId[] = [];
  for (const def of SHORTCUT_DEFINITIONS) {
    if (def.id === excludeActionId) continue;
    if (areBindingsEqual(bindings[def.id], candidate)) {
      conflicts.push(def.id);
    }
  }
  return conflicts;
}

/**
 * Resolves the active ShortcutBindingMap from stored custom overrides.
 */
export function resolveActiveBindings(
  customBindings?: Partial<Record<ShortcutActionId, KeyBinding>>
): ShortcutBindingMap {
  const defaults = getDefaultShortcutBindings();
  if (!customBindings) return defaults;

  const resolved: ShortcutBindingMap = { ...defaults };
  for (const def of SHORTCUT_DEFINITIONS) {
    if (!def.customizable) continue;
    const custom = sanitizeBinding(customBindings[def.id]);
    if (custom && !getReservedBindingReason(custom)) {
      resolved[def.id] = custom;
    }
  }
  return resolved;
}

export function loadShortcutPreferences(): StoredShortcutPreferences {
  const fallback: StoredShortcutPreferences = {
    version: 1,
    customBindings: {},
    enableOnTouchDevices: false,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(SHORTCUT_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredShortcutPreferences>;
    const customBindings: Partial<Record<ShortcutActionId, KeyBinding>> = {};
    if (parsed.customBindings && typeof parsed.customBindings === 'object') {
      for (const def of SHORTCUT_DEFINITIONS) {
        if (!def.customizable) continue;
        const candidate = sanitizeBinding(
          (parsed.customBindings as Record<string, unknown>)[def.id]
        );
        if (candidate && !getReservedBindingReason(candidate)) {
          customBindings[def.id] = candidate;
        }
      }
    }
    return {
      version: 1,
      customBindings,
      enableOnTouchDevices: Boolean(parsed.enableOnTouchDevices),
    };
  } catch {
    return fallback;
  }
}

export function saveShortcutPreferences(prefs: StoredShortcutPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // non-fatal when storage quota is unavailable
  }
}

/**
 * Returns true if the current device is primarily a touch-only device (no hover / coarse pointer).
 * Used to avoid interfering with touch interactions on phones while allowing desktop & hardware keyboard users.
 */
export function isTouchPrimaryDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  } catch {
    return false;
  }
}

export interface ElementLike {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

const NON_TEXT_INPUT_TYPES = new Set([
  'range',
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'color',
  'image',
  'hidden',
]);

/**
 * True when the focused element is a text-entry control (input text/number/search/etc., textarea,
 * select, or contentEditable) where typing shortcuts must NEVER interfere.
 */
export function isEditableTextTarget(target: ElementLike | null | undefined): boolean {
  if (!target) return false;
  const tag = (target.tagName || '').toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.getAttribute?.('role') === 'textbox') return true;
  if (tag === 'INPUT') {
    const inputType = (target.type || 'text').toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }
  return false;
}

/**
 * True when focus is on a native range slider (`<input type="range">`), where Left/Right/Up/Down/Home/End
 * adjust the slider value natively and should not hijack video seeking or caption selection.
 */
export function isRangeSliderTarget(target: ElementLike | null | undefined): boolean {
  if (!target) return false;
  const tag = (target.tagName || '').toUpperCase();
  return tag === 'INPUT' && (target.type || '').toLowerCase() === 'range';
}

/**
 * True when focus is on an interactive button or link where `Enter` or `Space` should activate the focused control
 * for full WCAG keyboard accessibility instead of being hijacked by global playback/edit shortcuts.
 */
export function isFocusableButtonOrLink(target: ElementLike | null | undefined): boolean {
  if (!target) return false;
  const tag = (target.tagName || '').toUpperCase();
  if (tag === 'BUTTON' || tag === 'A') return true;
  const role = target.getAttribute?.('role');
  return role === 'button' || role === 'link' || role === 'tab' || role === 'switch' || role === 'menuitem';
}

export interface ShortcutMatchContext {
  target?: ElementLike | null;
  hasVideo: boolean;
  timelineHasFocus: boolean;
  isModalOpen: boolean;
  isTouchDevice?: boolean;
  enableOnTouchDevices?: boolean;
}

const SLIDER_NATIVE_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/**
 * Matches a normalized keyboard event against the user's active bindings while strictly respecting:
 * 1) Text input safety (never blocks typing inside inputs/textareas/contenteditable)
 * 2) Native button/link/slider WCAG keyboard navigation
 * 3) Modal isolation (pauses canvas/timeline shortcuts when a dialog is open)
 * 4) Timeline focus scoping (Ctrl+A selects all captions ONLY when timeline has focus)
 * 5) Touch-device policy (disables desktop-only shortcuts on pure touch devices unless explicitly enabled)
 */
export function matchShortcutAction(
  event: {
    key: string;
    code?: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
  },
  bindings: ShortcutBindingMap,
  ctx: ShortcutMatchContext
): ShortcutActionId | null {
  const normalized = normalizeKeyboardEvent(event);
  if (!normalized) return null;

  const inTextEntry = isEditableTextTarget(ctx.target);
  const inRangeSlider = isRangeSliderTarget(ctx.target);
  const onButtonOrLink = isFocusableButtonOrLink(ctx.target);
  const skipDesktopOnly = Boolean(ctx.isTouchDevice && !ctx.enableOnTouchDevices);

  const candidates: ShortcutActionId[] = [];

  for (const def of SHORTCUT_DEFINITIONS) {
    if (skipDesktopOnly && def.desktopOnly) continue;
    if (!ctx.hasVideo && !def.allowWithoutVideo) continue;

    // When a modal/dialog is open, only allow Escape (to close) and Cmd/Ctrl+S
    if (ctx.isModalOpen && def.id !== 'cancelEdit' && def.id !== 'saveProject') {
      continue;
    }

    // Never interfere with text entry except explicit allowInTextInput actions (Escape, Save)
    if (inTextEntry && !def.allowInTextInput) {
      continue;
    }

    // Timeline-scoped shortcuts (e.g., Ctrl+A select all captions) only run when timeline has focus
    if (def.requiresTimelineFocus && !ctx.timelineHasFocus) {
      continue;
    }

    const activeBinding = bindings[def.id];
    let matched = areBindingsEqual(activeBinding, normalized);

    // Check default alternates ONLY if user has not customized this action away from default
    if (
      !matched &&
      def.defaultAlternates &&
      areBindingsEqual(activeBinding, def.defaultBinding)
    ) {
      matched = def.defaultAlternates.some((alt) => areBindingsEqual(alt, normalized));
    }

    if (!matched) continue;

    // Protect native range sliders from having bare arrow/home/end hijacked
    if (
      inRangeSlider &&
      !normalized.mod &&
      !normalized.alt &&
      SLIDER_NATIVE_KEYS.has(normalized.key)
    ) {
      continue;
    }

    // Protect focused buttons/links so Enter activates the focused button for keyboard accessibility
    // (Space toggles playback unless user explicitly tabbed onto a button/switch in a form/toolbar)
    if (
      onButtonOrLink &&
      !normalized.mod &&
      !normalized.alt &&
      !normalized.shift &&
      (normalized.key === 'Enter' || normalized.key === 'Space')
    ) {
      continue;
    }

    candidates.push(def.id);
  }

  return candidates[0] ?? null;
}

const KEY_DISPLAY_MAP_WIN: Record<string, string> = {
  Space: 'Space',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Home: 'Home',
  End: 'End',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Delete: 'Del',
  Backspace: 'Backspace',
  Enter: 'Enter',
  Escape: 'Esc',
  Equal: '+',
  NumpadAdd: '+',
  Minus: '-',
  NumpadSubtract: '-',
  Comma: ',',
  Period: '.',
  Slash: '/',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: "'",
};

const KEY_DISPLAY_MAP_MAC: Record<string, string> = {
  ...KEY_DISPLAY_MAP_WIN,
  Delete: '⌦ / ⌫',
  Backspace: '⌫',
  Enter: '↩',
  Escape: 'Esc',
  Home: 'Home',
  End: 'End',
};

function formatSingleKeyToken(key: string, platform: 'mac' | 'win', shift?: boolean): string {
  // Display Shift+/ cleanly as '?' when unmodified by Ctrl/Alt
  if (key === 'Slash' && shift) return '?';
  if (/^Key([A-Z])$/.test(key)) return key.slice(3);
  if (/^Digit([0-9])$/.test(key)) return key.slice(5);
  const table = platform === 'mac' ? KEY_DISPLAY_MAP_MAC : KEY_DISPLAY_MAP_WIN;
  return table[key] ?? key;
}

/**
 * Returns individual keycap tokens for rendering crisp `<kbd>` chips in the Help & Settings UI.
 */
export function formatBindingTokens(
  binding: KeyBinding,
  platform: 'mac' | 'win'
): string[] {
  // Special clean display for '?' (Shift + /) without other modifiers
  if (binding.key === 'Slash' && binding.shift && !binding.mod && !binding.alt) {
    return ['?'];
  }

  const tokens: string[] = [];
  if (binding.mod) {
    tokens.push(platform === 'mac' ? '⌘' : 'Ctrl');
  }
  if (binding.alt) {
    tokens.push(platform === 'mac' ? '⌥' : 'Alt');
  }
  if (binding.shift) {
    tokens.push(platform === 'mac' ? '⇧' : 'Shift');
  }
  tokens.push(formatSingleKeyToken(binding.key, platform, false));
  return tokens;
}

/**
 * Formats a KeyBinding into a compact tooltip string, e.g. "Ctrl+Shift+Z" on Windows/Linux or "⌘⇧Z" on Mac.
 */
export function formatBindingLabel(
  binding: KeyBinding,
  platform: 'mac' | 'win' = isApplePlatform() ? 'mac' : 'win'
): string {
  const tokens = formatBindingTokens(binding, platform);
  if (platform === 'mac') {
    const hasOnlySymbolsOrSingle = tokens.every((t) => t.length === 1);
    return hasOnlySymbolsOrSingle ? tokens.join('') : tokens.join(' + ');
  }
  return tokens.join('+');
}

/**
 * Builds a clean button tooltip including the current platform shortcut, e.g. "Play / Pause (Space)".
 */
export function formatShortcutTooltip(
  actionLabel: string,
  binding: KeyBinding | undefined,
  platform: 'mac' | 'win' = isApplePlatform() ? 'mac' : 'win'
): string {
  if (!binding) return actionLabel;
  return `${actionLabel} (${formatBindingLabel(binding, platform)})`;
}
