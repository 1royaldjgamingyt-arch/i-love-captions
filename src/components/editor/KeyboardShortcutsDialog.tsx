import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Keyboard,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  X,
} from 'lucide-react';
import { isApplePlatform } from '../../lib/historyManager';
import {
  areBindingsEqual,
  findShortcutConflicts,
  formatBindingLabel,
  formatBindingTokens,
  getReservedBindingReason,
  getShortcutDefinition,
  KeyBinding,
  normalizeKeyboardEvent,
  SHORTCUT_CATEGORY_META,
  SHORTCUT_DEFINITIONS,
  ShortcutActionId,
  ShortcutBindingMap,
  ShortcutCategory,
} from '../../lib/keyboardShortcuts';

export type ShortcutDialogTab = 'help' | 'customize';

interface KeyboardShortcutsDialogProps {
  open: boolean;
  initialTab?: ShortcutDialogTab;
  bindings: ShortcutBindingMap;
  customBindings: Partial<Record<ShortcutActionId, KeyBinding>>;
  isTouchDevice: boolean;
  enableOnTouchDevices: boolean;
  onClose: () => void;
  onUpdateBinding: (actionId: ShortcutActionId, nextBinding: KeyBinding, swapWithId?: ShortcutActionId) => void;
  onResetSingleBinding: (actionId: ShortcutActionId) => void;
  onRestoreAllDefaults: () => void;
  onToggleEnableOnTouch: (enabled: boolean) => void;
}

interface PendingConflict {
  actionId: ShortcutActionId;
  candidate: KeyBinding;
  conflictId: ShortcutActionId;
}

const CATEGORY_ORDER: ShortcutCategory[] = ['playback', 'editing', 'timeline', 'workspace'];

const KeycapGroup: React.FC<{
  binding: KeyBinding;
  platform: 'mac' | 'win';
  emphasized?: boolean;
}> = ({ binding, platform, emphasized = false }) => {
  const tokens = formatBindingTokens(binding, platform);
  return (
    <span className="inline-flex items-center gap-1 flex-wrap justify-end">
      {tokens.map((token, idx) => (
        <React.Fragment key={`${token}-${idx}`}>
          {idx > 0 && platform === 'win' && (
            <span aria-hidden="true" className="text-[10px] text-slate-600">
              +
            </span>
          )}
          <kbd
            className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md border font-mono text-[11px] font-medium tabular-nums leading-none ${
              emphasized
                ? 'bg-[#171B2A] border-indigo-400/45 text-indigo-100'
                : 'bg-[#0B0C10] border-white/[0.12] text-slate-200'
            }`}
          >
            {token}
          </kbd>
        </React.Fragment>
      ))}
    </span>
  );
};

export const KeyboardShortcutsDialog: React.FC<KeyboardShortcutsDialogProps> = ({
  open,
  initialTab = 'help',
  bindings,
  customBindings,
  isTouchDevice,
  enableOnTouchDevices,
  onClose,
  onUpdateBinding,
  onResetSingleBinding,
  onRestoreAllDefaults,
  onToggleEnableOnTouch,
}) => {
  const isMac = useMemo(() => isApplePlatform(), []);
  const activePlatform: 'mac' | 'win' = isMac ? 'mac' : 'win';

  const [activeTab, setActiveTab] = useState<ShortcutDialogTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ShortcutCategory | 'all'>('all');
  const [recordingActionId, setRecordingActionId] = useState<ShortcutActionId | null>(null);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [pendingConflict, setPendingConflict] = useState<PendingConflict | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, 2600);
  };

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setRecordingActionId(null);
    setRecordError(null);
    setPendingConflict(null);
    // Move keyboard focus cleanly into the dialog for accessibility
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, initialTab]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  // Capture key combinations when recording a custom shortcut, or close dialog on Escape
  useEffect(() => {
    if (!open) return;

    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      if (recordingActionId) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
          setRecordingActionId(null);
          setRecordError(null);
          setPendingConflict(null);
          return;
        }

        const candidate = normalizeKeyboardEvent(e);
        if (!candidate) {
          // Bare modifier press — wait for the actual key
          return;
        }

        const reservedReason = getReservedBindingReason(candidate);
        if (reservedReason) {
          setRecordError(reservedReason);
          setPendingConflict(null);
          return;
        }

        const conflicts = findShortcutConflicts(bindings, candidate, recordingActionId);
        if (conflicts.length > 0) {
          setPendingConflict({
            actionId: recordingActionId,
            candidate,
            conflictId: conflicts[0],
          });
          setRecordError(null);
          setRecordingActionId(null);
          return;
        }

        const def = getShortcutDefinition(recordingActionId);
        onUpdateBinding(recordingActionId, candidate);
        setRecordingActionId(null);
        setRecordError(null);
        setPendingConflict(null);
        flashStatus(`Updated "${def.label}" to ${formatBindingLabel(candidate, activePlatform)}`);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (pendingConflict) {
          setPendingConflict(null);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', handleCaptureKeyDown, true);
  }, [
    open,
    recordingActionId,
    bindings,
    activePlatform,
    onUpdateBinding,
    onClose,
    pendingConflict,
  ]);

  const customizedCount = useMemo(() => {
    return SHORTCUT_DEFINITIONS.filter((def) => {
      const custom = customBindings[def.id];
      return Boolean(custom && !areBindingsEqual(custom, def.defaultBinding));
    }).length;
  }, [customBindings]);

  const filteredByCategory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CATEGORY_ORDER.filter((cat) => categoryFilter === 'all' || categoryFilter === cat)
      .map((category) => {
        const items = SHORTCUT_DEFINITIONS.filter((def) => {
          if (def.category !== category) return false;
          if (!q) return true;
          const binding = bindings[def.id];
          const winLabel = formatBindingLabel(binding, 'win').toLowerCase();
          const macLabel = formatBindingLabel(binding, 'mac').toLowerCase();
          const catLabel = SHORTCUT_CATEGORY_META[category].label.toLowerCase();
          return (
            def.label.toLowerCase().includes(q) ||
            def.description.toLowerCase().includes(q) ||
            (def.scopeNote && def.scopeNote.toLowerCase().includes(q)) ||
            winLabel.includes(q) ||
            macLabel.includes(q) ||
            catLabel.includes(q)
          );
        });
        return { category, items };
      })
      .filter((group) => group.items.length > 0);
  }, [bindings, categoryFilter, searchQuery]);

  const totalMatches = useMemo(
    () => filteredByCategory.reduce((sum, g) => sum + g.items.length, 0),
    [filteredByCategory]
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !recordingActionId) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[92dvh] sm:max-h-[86dvh] rounded-t-2xl sm:rounded-2xl bg-[#11131C] border border-white/[0.12] shadow-2xl flex flex-col overflow-hidden pb-safe cf-sheet-enter sm:animate-none">
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-white/[0.08] flex items-start justify-between gap-3 bg-[#141722]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-indigo-400 shrink-0" />
              <h2
                id="keyboard-shortcuts-dialog-title"
                className="font-display text-base sm:text-lg font-bold text-white"
              >
                Keyboard Shortcuts
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Detected layout: <strong className="text-slate-200">{isMac ? 'macOS' : 'Windows / Linux'}</strong>
              <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
              <span className="tabular-nums">{SHORTCUT_DEFINITIONS.length} shortcuts</span>
              {customizedCount > 0 && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                  <span className="text-indigo-300 tabular-nums">{customizedCount} customized</span>
                </>
              )}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts dialog"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher + Search + Category Filter */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-white/[0.08] bg-[#0E1017] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Segmented Mode Tabs */}
            <div
              role="tablist"
              aria-label="Keyboard shortcuts view"
              className="inline-flex items-center p-1 rounded-lg bg-[#161925] border border-white/[0.08] self-start"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'help'}
                onClick={() => {
                  setActiveTab('help');
                  setRecordingActionId(null);
                  setRecordError(null);
                  setPendingConflict(null);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  activeTab === 'help'
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Keyboard className="w-3.5 h-3.5" />
                Shortcut Guide
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'customize'}
                onClick={() => setActiveTab('customize')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  activeTab === 'customize'
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Customize
              </button>
            </div>

            {/* Live Search Field */}
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search actions or keys (e.g. zoom, Ctrl+D)..."
                aria-label="Search keyboard shortcuts"
                className="w-full min-h-[40px] sm:min-h-[34px] pl-9 pr-8 py-1.5 rounded-lg bg-[#161925] border border-white/[0.09] text-xs text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear shortcut search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'playback', label: 'Playback' },
                  { id: 'editing', label: 'Caption Editing' },
                  { id: 'timeline', label: 'Timeline' },
                  { id: 'workspace', label: 'Workspace' },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategoryFilter(id)}
                  className={`min-h-[34px] sm:min-h-[28px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    categoryFilter === id
                      ? 'bg-white/[0.12] text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'customize' && (
              <button
                type="button"
                disabled={customizedCount === 0}
                onClick={() => {
                  setRecordingActionId(null);
                  setRecordError(null);
                  setPendingConflict(null);
                  onRestoreAllDefaults();
                  flashStatus('Restored all default keyboard shortcuts');
                }}
                className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[28px] px-2.5 rounded-md text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <RotateCcw className="w-3 h-3" />
                Restore Defaults
              </button>
            )}
          </div>
        </div>

        {/* Live Touch-Device Policy Banner (visible on touch devices or inside Customize tab) */}
        {isTouchDevice && (
          <div className="px-5 py-2.5 bg-indigo-500/[0.08] border-b border-indigo-400/20 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Smartphone className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-slate-200 font-medium">Touch device detected</p>
                <p className="text-[11px] text-slate-400">
                  Desktop-only shortcuts are paused so on-screen touch controls work cleanly. Enable if you connected an external keyboard.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enableOnTouchDevices}
              aria-label="Enable desktop keyboard shortcuts on this touch device"
              onClick={() => {
                onToggleEnableOnTouch(!enableOnTouchDevices);
                flashStatus(
                  !enableOnTouchDevices
                    ? 'External keyboard shortcuts enabled'
                    : 'Desktop shortcuts paused for touch mode'
                );
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                enableOnTouchDevices
                  ? 'bg-indigo-500 border-indigo-400'
                  : 'bg-[#181B27] border-white/[0.14]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${
                  enableOnTouchDevices ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        )}

        {/* Active Recording / Validation / Conflict Feedback Banners */}
        {recordingActionId && (
          <div
            role="status"
            aria-live="assertive"
            className="px-5 py-3 bg-indigo-500/15 border-b border-indigo-400/35 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="text-indigo-100 font-medium">
              Press the new key combination for{' '}
              <strong className="text-white">
                {getShortcutDefinition(recordingActionId).label}
              </strong>
              …
            </span>
            <button
              type="button"
              onClick={() => {
                setRecordingActionId(null);
                setRecordError(null);
              }}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium"
            >
              Cancel (Esc)
            </button>
          </div>
        )}

        {recordError && (
          <div
            role="alert"
            className="px-5 py-2.5 bg-rose-500/12 border-b border-rose-400/30 flex items-center justify-between gap-2 text-xs text-rose-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{recordError}</span>
            </div>
            <button
              type="button"
              onClick={() => setRecordError(null)}
              aria-label="Dismiss shortcut error"
              className="p-1 text-rose-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingConflict && (
          <div
            role="alert"
            className="px-5 py-3 bg-amber-500/12 border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-mono text-white">
                  {formatBindingLabel(pendingConflict.candidate, activePlatform)}
                </strong>{' '}
                is already assigned to{' '}
                <strong className="text-white">
                  {getShortcutDefinition(pendingConflict.conflictId).label}
                </strong>
                . Swap shortcuts between these two actions?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const targetDef = getShortcutDefinition(pendingConflict.actionId);
                  const conflictDef = getShortcutDefinition(pendingConflict.conflictId);
                  onUpdateBinding(
                    pendingConflict.actionId,
                    pendingConflict.candidate,
                    pendingConflict.conflictId
                  );
                  setPendingConflict(null);
                  flashStatus(`Swapped shortcuts between "${targetDef.label}" and "${conflictDef.label}"`);
                }}
                className="min-h-[34px] px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors whitespace-nowrap"
              >
                Swap Shortcuts
              </button>
              <button
                type="button"
                onClick={() => setPendingConflict(null)}
                className="min-h-[34px] px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Shortcuts List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {totalMatches === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-200">No matching shortcuts found</p>
              <p className="text-xs text-slate-500">
                Try searching for an action like “play”, “undo”, “zoom”, or a key like “Alt”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                }}
                className="mt-2 inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 transition-colors"
              >
                Clear search & filters
              </button>
            </div>
          ) : (
            filteredByCategory.map(({ category, items }) => (
              <section key={category} aria-labelledby={`shortcut-cat-${category}`}>
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-white/[0.08]">
                  <div>
                    <h3
                      id={`shortcut-cat-${category}`}
                      className="text-xs font-semibold text-white tracking-wide"
                    >
                      {SHORTCUT_CATEGORY_META[category].label}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {SHORTCUT_CATEGORY_META[category].description}
                    </p>
                  </div>

                  {activeTab === 'help' && (
                    <div className="hidden sm:grid grid-cols-2 gap-4 w-64 text-right text-[11px] font-medium shrink-0">
                      <span className={!isMac ? 'text-indigo-300' : 'text-slate-500'}>
                        Windows / Linux
                      </span>
                      <span className={isMac ? 'text-indigo-300' : 'text-slate-500'}>
                        macOS
                      </span>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-white/[0.05]">
                  {items.map((def) => {
                    const currentBinding = bindings[def.id];
                    const isCustomized = !areBindingsEqual(currentBinding, def.defaultBinding);
                    const isRecordingThis = recordingActionId === def.id;

                    return (
                      <div
                        key={def.id}
                        className={`py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                          isRecordingThis ? 'bg-indigo-500/[0.08] -mx-2 px-2 rounded-lg' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-xs font-medium text-slate-100">
                              {def.label}
                            </span>
                            {isCustomized && (
                              <span className="text-[11px] text-indigo-300 font-medium">
                                · Custom
                              </span>
                            )}
                            {def.scopeNote && (
                              <span className="text-[11px] text-slate-500">
                                · {def.scopeNote}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            {def.description}
                          </p>
                        </div>

                        {activeTab === 'help' ? (
                          <div className="flex sm:grid sm:grid-cols-2 items-center justify-between sm:justify-items-end gap-4 sm:w-64 shrink-0">
                            <div className="flex items-center gap-1.5 sm:block">
                              <span className="sm:hidden text-[10px] text-slate-500">Win:</span>
                              <KeycapGroup
                                binding={currentBinding}
                                platform="win"
                                emphasized={!isMac}
                              />
                            </div>
                            <div className="flex items-center gap-1.5 sm:block">
                              <span className="sm:hidden text-[10px] text-slate-500">Mac:</span>
                              <KeycapGroup
                                binding={currentBinding}
                                platform="mac"
                                emphasized={isMac}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            <KeycapGroup
                              binding={currentBinding}
                              platform={activePlatform}
                              emphasized={isCustomized}
                            />

                            {def.customizable ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRecordError(null);
                                    setPendingConflict(null);
                                    setRecordingActionId(isRecordingThis ? null : def.id);
                                  }}
                                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                                    isRecordingThis
                                      ? 'border-indigo-400 bg-indigo-500 text-white'
                                      : 'border-white/[0.1] bg-white/[0.05] hover:bg-white/[0.12] text-slate-200'
                                  }`}
                                >
                                  {isRecordingThis ? 'Listening…' : 'Change'}
                                </button>
                                {isCustomized && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onResetSingleBinding(def.id);
                                      flashStatus(`Reset "${def.label}" to default`);
                                    }}
                                    title={`Reset "${def.label}" to default (${formatBindingLabel(
                                      def.defaultBinding,
                                      activePlatform
                                    )})`}
                                    aria-label={`Reset ${def.label} to default`}
                                    className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500 px-1.5">System</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0E1017] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-[11px] text-slate-400 min-w-0">
            {statusMessage ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-emerald-300 font-medium"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                {statusMessage}
              </span>
            ) : (
              <span>
                Shortcuts pause automatically while typing inside caption text fields. Preferences save locally on this device.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] sm:min-h-[32px] px-4 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
