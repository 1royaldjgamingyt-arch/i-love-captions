import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Film,
  FolderOpen,
  Keyboard,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Subtitles,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { isApplePlatform } from '../../lib/historyManager';
import {
  formatBindingLabel,
  formatShortcutTooltip,
  getDefaultShortcutBindings,
  ShortcutBindingMap,
} from '../../lib/keyboardShortcuts';
import {
  CaptionSegment,
  CaptionStyle,
  ExportConfig,
  ProjectVideoMetadata,
  VideoMetadata,
} from '../../types/caption';
import { extractVideoMetadata, formatBytes, formatDuration } from '../../lib/audioExtractor';

export type ProjectSaveState = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

interface ProjectHeaderBarProps {
  projectName: string;
  saveState: ProjectSaveState;
  lastSavedAt: number | null;
  saveConfirmation: string | null;
  saveError: string | null;
  isQuotaError?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  nextUndoLabel?: string | null;
  nextRedoLabel?: string | null;
  historyFeedback?: string | null;
  onUndo?: () => void;
  onRedo?: () => void;
  onRenameProject: (nextName: string) => void;
  onManualSave: () => void;
  onNewProject: () => void;
  onOpenProjectsModal: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onDismissError: () => void;
  shortcutBindings?: ShortcutBindingMap;
  onOpenShortcuts?: () => void;
}

function formatSavedClock(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'just now';
  }
}

export const ProjectHeaderBar: React.FC<ProjectHeaderBarProps> = ({
  projectName,
  saveState,
  lastSavedAt,
  saveConfirmation,
  saveError,
  isQuotaError = false,
  canUndo = false,
  canRedo = false,
  nextUndoLabel = null,
  nextRedoLabel = null,
  historyFeedback = null,
  onUndo,
  onRedo,
  onRenameProject,
  onManualSave,
  onNewProject,
  onOpenProjectsModal,
  onExportBackup,
  onImportBackupFile,
  onDismissError,
  shortcutBindings,
  onOpenShortcuts,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const isMac = useMemo(() => isApplePlatform(), []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);
  const platform: 'mac' | 'win' = isMac ? 'mac' : 'win';
  const activeBindings = useMemo(
    () => shortcutBindings ?? getDefaultShortcutBindings(),
    [shortcutBindings]
  );
  const undoShortcut = formatBindingLabel(activeBindings.undo, platform);
  const redoShortcut = formatBindingLabel(activeBindings.redo, platform);
  const saveTooltip = formatShortcutTooltip('Save project locally', activeBindings.saveProject, platform);
  const shortcutsTooltip = formatShortcutTooltip(
    'Keyboard shortcuts & customization',
    activeBindings.openShortcutHelp,
    platform
  );
  const undoTooltip = nextUndoLabel
    ? `Undo: ${nextUndoLabel} (${undoShortcut})`
    : `Undo (${undoShortcut})`;
  const redoTooltip = nextRedoLabel
    ? `Redo: ${nextRedoLabel} (${redoShortcut})`
    : `Redo (${redoShortcut})`;

  const commitName = () => {
    const cleaned = draftName.trim();
    if (cleaned && cleaned !== projectName) {
      onRenameProject(cleaned);
    }
    setEditingName(false);
  };

  return (
    <div className="bg-[#0E1017] border-b border-white/[0.08] px-safe">
      <div className="max-w-[1920px] mx-auto px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2">
        {/* Left: Editable Project Name + Live Save State */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-3 gap-y-0.5 min-w-0 flex-1">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitName();
              }}
              className="flex items-center gap-1.5 min-w-0 max-w-full"
            >
              <input
                type="text"
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDraftName(projectName);
                    setEditingName(false);
                  }
                }}
                aria-label="Project name"
                className="min-h-[36px] sm:min-h-[34px] w-full max-w-[190px] sm:max-w-[260px] px-2.5 py-1 rounded-lg bg-[#161924] border border-indigo-400 text-xs sm:text-sm font-semibold text-white focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Confirm project name"
                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:w-8 sm:h-8 rounded-lg bg-indigo-500 text-white hover:bg-indigo-400 shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftName(projectName);
                setEditingName(true);
              }}
              title="Click to rename project"
              className="group inline-flex items-center gap-1.5 min-h-[32px] sm:min-h-[34px] max-w-full sm:max-w-[300px] px-1.5 sm:px-2 py-0.5 sm:py-1 -ml-1.5 sm:-ml-2 rounded-lg hover:bg-white/[0.05] text-left transition-colors min-w-0"
            >
              <span className="text-xs sm:text-sm font-semibold text-white truncate">
                {projectName}
              </span>
              <Pencil className="w-3 h-3 text-slate-500 group-hover:text-indigo-300 shrink-0 transition-colors" />
            </button>
          )}

          {/* Save Status & Brief History Confirmation Feedback (clean unboxed text) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-medium min-w-0">
            {saveState === 'saving' ? (
              <span className="inline-flex items-center gap-1 text-indigo-300">
                <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin shrink-0" />
                Saving…
              </span>
            ) : saveState === 'error' ? (
              <span className="inline-flex items-center gap-1 text-rose-300">
                <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                {isQuotaError ? 'Storage full' : 'Save failed'}
              </span>
            ) : saveState === 'unsaved' ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                Unsaved
                <span className="hidden sm:inline">changes</span>
              </span>
            ) : lastSavedAt ? (
              <span className="inline-flex items-center gap-1 text-emerald-300/90 font-mono tabular-nums truncate">
                <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">
                  {saveConfirmation || `Saved ${formatSavedClock(lastSavedAt)}`}
                </span>
              </span>
            ) : (
              <span className="text-slate-500">Auto-save ready</span>
            )}

            {historyFeedback && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-slate-600">
                  ·
                </span>
                <span
                  role="status"
                  aria-live="polite"
                  className="hidden sm:inline text-indigo-200 truncate max-w-[220px] sm:max-w-[280px]"
                >
                  {historyFeedback}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Undo/Redo, Manual Save, and Desktop Direct Actions / Mobile Overflow Menu */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            aria-label="Import project backup file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBackupFile(f);
              e.target.value = '';
            }}
          />

          {onUndo && onRedo && (
            <div
              role="group"
              aria-label="Undo and Redo controls"
              className="inline-flex items-center rounded-lg bg-white/[0.04] border border-white/[0.08] p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title={undoTooltip}
                aria-label={undoTooltip}
                className="inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] min-w-[36px] sm:min-w-[32px] px-1.5 sm:px-2 rounded-md text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Undo</span>
              </button>
              <span className="w-px h-4 bg-white/[0.08]" aria-hidden="true" />
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title={redoTooltip}
                aria-label={redoTooltip}
                className="inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] min-w-[36px] sm:min-w-[32px] px-1.5 sm:px-2 rounded-md text-xs font-medium text-slate-200 hover:text-white hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors whitespace-nowrap"
              >
                <Redo2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Redo</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onManualSave}
            disabled={saveState === 'saving'}
            title={saveTooltip}
            aria-label="Save project locally"
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[36px] min-w-[38px] sm:min-w-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Save Project</span>
          </button>

          {/* Desktop & Tablet Direct Project Actions */}
          <button
            type="button"
            onClick={onNewProject}
            className="hidden sm:inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New Project</span>
            <span className="md:hidden">New</span>
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            title="Download project backup JSON (captions, styles, timeline & settings)"
            aria-label="Export project JSON backup"
            className="hidden md:inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Backup</span>
          </button>

          <button
            type="button"
            onClick={() => importRef.current?.click()}
            title="Import a previously exported I Love Captions .json backup"
            aria-label="Import project JSON backup"
            className="hidden md:inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={onOpenProjectsModal}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>

          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              title={shortcutsTooltip}
              aria-label={shortcutsTooltip}
              className="hidden md:inline-flex items-center justify-center min-h-[36px] min-w-[36px] px-2 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors whitespace-nowrap"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Mobile & Small-Tablet Project Actions Overflow Menu */}
          <div ref={mobileMenuRef} className="relative md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="More project actions"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] rounded-lg text-slate-200 bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {mobileMenuOpen && (
              <div
                role="menu"
                aria-label="Project menu"
                className="absolute right-0 mt-1.5 w-52 rounded-xl bg-[#151824] border border-white/[0.14] shadow-2xl py-1.5 z-50 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenProjectsModal();
                  }}
                  className="sm:hidden w-full flex items-center gap-2.5 min-h-[42px] px-3.5 text-left text-indigo-200 hover:bg-white/[0.07] font-medium"
                >
                  <FolderOpen className="w-4 h-4 shrink-0" />
                  My Projects
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNewProject();
                  }}
                  className="sm:hidden w-full flex items-center gap-2.5 min-h-[42px] px-3.5 text-left text-slate-200 hover:bg-white/[0.07]"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  New Project
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onExportBackup();
                  }}
                  className="w-full flex items-center gap-2.5 min-h-[42px] px-3.5 text-left text-slate-200 hover:bg-white/[0.07]"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  Export JSON Backup
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    importRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 min-h-[42px] px-3.5 text-left text-slate-200 hover:bg-white/[0.07]"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  Import JSON Backup
                </button>
                {onOpenShortcuts && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenShortcuts();
                    }}
                    className="w-full flex items-center gap-2.5 min-h-[42px] px-3.5 text-left text-slate-200 hover:bg-white/[0.07] border-t border-white/[0.08] mt-1 pt-1"
                  >
                    <Keyboard className="w-4 h-4 shrink-0" />
                    Keyboard Shortcuts
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Explicit Quota / Storage Error Banner */}
      {saveError && (
        <div
          role="alert"
          className="px-3 sm:px-4 py-2 bg-rose-500/12 border-t border-rose-400/25 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{saveError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportBackup}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-medium whitespace-nowrap"
            >
              Download JSON Backup
            </button>
            <button
              type="button"
              onClick={onOpenProjectsModal}
              className="px-2.5 py-1 rounded-md bg-rose-500/25 hover:bg-rose-500/35 text-rose-100 font-medium whitespace-nowrap"
            >
              Manage Storage
            </button>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss storage error"
              className="p-1 text-rose-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface MissingVideoReconnectCardProps {
  projectName: string;
  expectedVideo?: ProjectVideoMetadata;
  segments: CaptionSegment[];
  style: CaptionStyle;
  exportConfig: ExportConfig;
  lastSavedAt: number | null;
  onReconnectVideo: (meta: VideoMetadata) => void;
  onExportBackup: () => void;
  onDownloadSrt: () => void;
  onStartNewProject: () => void;
  onOpenProjectsModal: () => void;
}

/**
 * Shown when reopening a saved project or imported backup whose original local video binary
 * is not automatically available to the browser after closing/reloading the session.
 */
export const MissingVideoReconnectCard: React.FC<MissingVideoReconnectCardProps> = ({
  projectName,
  expectedVideo,
  segments,
  style,
  exportConfig,
  lastSavedAt,
  onReconnectVideo,
  onExportBackup,
  onDownloadSrt,
  onStartNewProject,
  onOpenProjectsModal,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loadingPct, setLoadingPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setLoadingPct(12);
    try {
      const meta = await extractVideoMetadata(file, (pct) => setLoadingPct(pct));
      onReconnectVideo(meta);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to decode the selected video file.'
      );
    } finally {
      setLoadingPct(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const ratioLabel =
    exportConfig.aspectRatio === 'original'
      ? 'Original'
      : exportConfig.aspectRatio === 'custom'
      ? `${exportConfig.customWidth}×${exportConfig.customHeight}`
      : exportConfig.aspectRatio;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-2xl border p-6 sm:p-8 transition-colors space-y-5 ${
          dragging
            ? 'border-indigo-400 bg-indigo-500/12'
            : 'border-white/[0.12] bg-[#12141E]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/*,.mp4,.mov,.webm,.m4v,.mkv,.ogv,.avi,.3gp"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />

        {/* Restored Project Summary Header */}
        <div className="flex flex-col sm:flex-row items-start gap-4">
          {expectedVideo?.thumbnailDataUrl ? (
            <img
              src={expectedVideo.thumbnailDataUrl}
              alt={`Saved thumbnail for ${projectName}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full sm:w-36 h-24 rounded-xl object-cover border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-full sm:w-36 h-24 rounded-xl bg-[#0B0C10] border border-white/10 flex flex-col items-center justify-center text-slate-500 shrink-0">
              <Film className="w-6 h-6 mb-1" />
              <span className="text-[11px] font-mono">{ratioLabel}</span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-medium text-amber-300">
              Original video file needs to be reconnected
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {projectName}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              For your privacy, browsers do not keep direct file access to local videos after
              closing or refreshing a tab. Select the original video from your device to resume
              editing with all saved captions, timeline edits, font settings, and aspect ratio
              intact.
            </p>
          </div>
        </div>

        {/* Restored State Metadata Row (clean unboxed metadata) */}
        <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/[0.07] space-y-2 text-xs">
          {expectedVideo && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300">
              <span className="text-slate-500">Expected video:</span>
              <strong className="text-white break-all">{expectedVideo.name}</strong>
              {expectedVideo.duration > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDuration(expectedVideo.duration)}
                  </span>
                </>
              )}
              {expectedVideo.width > 0 && expectedVideo.height > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {expectedVideo.width}×{expectedVideo.height}
                  </span>
                </>
              )}
              {expectedVideo.sizeBytes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(expectedVideo.sizeBytes)}
                  </span>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-400">
            <span className="text-emerald-300 font-medium">
              Restored: {segments.length} {segments.length === 1 ? 'caption' : 'captions'}
            </span>
            <span aria-hidden="true">·</span>
            <span>Font: {style.fontFamily}</span>
            <span aria-hidden="true">·</span>
            <span>Ratio: {ratioLabel}</span>
            {lastSavedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Last saved {formatSavedClock(lastSavedAt)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Primary Reconnect Action */}
        {loadingPct !== null ? (
          <div className="space-y-2 py-2">
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-blue-400 transition-all duration-150"
                style={{ width: `${loadingPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-300 font-mono tabular-nums text-center">
              Reconnecting local video ({loadingPct}%)…
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-sm"
            >
              <Film className="w-4 h-4" />
              Select Original Video to Resume
            </button>

            <button
              type="button"
              onClick={onOpenProjectsModal}
              className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" />
              All Projects
            </button>
          </div>
        )}

        {/* Useful Secondary Actions while video is detached */}
        <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {segments.length > 0 && (
              <button
                type="button"
                onClick={onDownloadSrt}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
              >
                <Subtitles className="w-3.5 h-3.5" />
                Download Restored .SRT
              </button>
            )}
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backup (.json)
            </button>
          </div>

          <button
            type="button"
            onClick={onStartNewProject}
            className="text-slate-400 hover:text-white font-medium min-h-[36px] px-2 transition-colors"
          >
            Start a Different Project
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>Your video stays locally on your device and is never uploaded.</span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
