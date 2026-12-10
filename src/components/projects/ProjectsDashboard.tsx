import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CaptionProject, ProjectStatus, StorageQuotaInfo } from '../../types/caption';
import { formatDuration } from '../../lib/audioExtractor';
import {
  deleteAllLocalProjects,
  deleteProjectById,
  downloadProjectBackup,
  duplicateProjectById,
  formatStorageBytes,
  getStorageQuotaDetails,
  importProjectBackupFile,
  listProjects,
  ProjectSortMode,
  renameProjectById,
} from '../../lib/storage';

interface ProjectsDashboardProps {
  activeProjectId?: string | null;
  onOpenProject: (project: CaptionProject) => void;
  onCreateNewProject: () => void;
  onProjectsMutated?: () => void;
  /** Compact mode when rendered inside a modal/drawer inside the editor */
  compact?: boolean;
  /** Render the main title as an H1 when displayed on the standalone /projects route */
  asPageHeading?: boolean;
  onClose?: () => void;
}

const STATUS_LABELS: Record<ProjectStatus, { label: string; colorClass: string }> = {
  draft: { label: 'Draft', colorClass: 'text-slate-400' },
  transcribed: { label: 'Transcribed', colorClass: 'text-sky-300' },
  styled: { label: 'Styled', colorClass: 'text-indigo-300' },
  exported: { label: 'Exported', colorClass: 'text-emerald-300' },
};

function formatEditedDate(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return 'Unknown date';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: new Date(ts).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved locally';
  }
}

export const ProjectsDashboard: React.FC<ProjectsDashboardProps> = ({
  activeProjectId,
  onOpenProject,
  onCreateNewProject,
  onProjectsMutated,
  compact = false,
  asPageHeading = false,
  onClose,
}) => {
  const [projects, setProjects] = useState<CaptionProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<ProjectSortMode>('updatedAt');
  const [searchQuery, setSearchQuery] = useState('');
  const [storageInfo, setStorageInfo] = useState<StorageQuotaInfo | null>(null);

  // Inline rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Confirmation dialogs (strictly in-app accessible modals, never window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<CaptionProject | null>(null);
  const [confirmDeleteAllOpen, setConfirmDeleteAllOpen] = useState(false);

  // Feedback banners
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
    openProject?: CaptionProject;
  } | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    const [list, quota] = await Promise.all([
      listProjects(sortBy),
      getStorageQuotaDetails(),
    ]);
    setProjects(list);
    setStorageInfo(quota);
    setLoading(false);
  }, [sortBy]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.videoMeta?.name || '').toLowerCase().includes(q) ||
        p.style.fontFamily.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q) ||
        p.transcription.fullText.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const handleStartRename = (proj: CaptionProject) => {
    setRenamingId(proj.id);
    setRenameValue(proj.name);
  };

  const handleCommitRename = async (id: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    const res = await renameProjectById(id, trimmed);
    setRenamingId(null);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error || 'Could not rename project.' });
      return;
    }
    setFeedback({ kind: 'success', text: `Renamed project to "${trimmed}".` });
    await refreshAll();
    onProjectsMutated?.();
  };

  const handleDuplicate = async (proj: CaptionProject) => {
    const res = await duplicateProjectById(proj.id);
    if (!res.ok || !res.project) {
      setFeedback({ kind: 'error', text: res.error || 'Could not duplicate project.' });
      return;
    }
    setFeedback({
      kind: 'success',
      text: `Created duplicate "${res.project.name}".`,
      openProject: res.project,
    });
    await refreshAll();
    onProjectsMutated?.();
  };

  const handleConfirmDeleteOne = async () => {
    if (!deleteTarget) return;
    const deletedName = deleteTarget.name;
    await deleteProjectById(deleteTarget.id);
    setDeleteTarget(null);
    setFeedback({ kind: 'info', text: `Deleted "${deletedName}" from this device.` });
    await refreshAll();
    onProjectsMutated?.();
  };

  const handleConfirmDeleteAll = async () => {
    await deleteAllLocalProjects();
    setConfirmDeleteAllOpen(false);
    setFeedback({ kind: 'info', text: 'Deleted all local projects from browser storage.' });
    await refreshAll();
    onProjectsMutated?.();
  };

  const handleExportBackup = (proj: CaptionProject) => {
    try {
      const filename = downloadProjectBackup(proj);
      setFeedback({
        kind: 'success',
        text: `Downloaded project backup "${filename}" (captions, styles, timeline & settings; video binary excluded).`,
      });
    } catch {
      setFeedback({ kind: 'error', text: 'Could not generate project backup JSON.' });
    }
  };

  const handleImportBackupFile = async (file: File | undefined | null) => {
    if (!file) return;
    const res = await importProjectBackupFile(file);
    if (importInputRef.current) {
      importInputRef.current.value = '';
    }
    if (!res.ok || !res.project) {
      setFeedback({ kind: 'error', text: res.error || 'Failed to import project backup.' });
      return;
    }
    const warningNote = res.warnings?.[0] ? ` ${res.warnings[0]}` : '';
    setFeedback({
      kind: 'success',
      text: `Imported "${res.project.name}" (${res.project.segments.length} captions).${warningNote}`,
      openProject: res.project,
    });
    await refreshAll();
    onProjectsMutated?.();
  };

  return (
    <div className="flex flex-col h-full text-slate-200">
      {/* Header & Primary Actions */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          compact ? 'px-4 sm:px-5 pt-4 pb-3 border-b border-white/[0.08]' : 'mb-6'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            {asPageHeading && !compact ? (
              <h1 className="font-display font-bold tracking-tight text-white text-2xl sm:text-3xl">
                My Projects
              </h1>
            ) : (
              <h2
                className={`font-display font-bold tracking-tight text-white ${
                  compact ? 'text-lg' : 'text-2xl sm:text-3xl'
                }`}
              >
                My Projects
              </h2>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close My Projects"
                className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            All caption projects are saved privately in your browser&apos;s local IndexedDB storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Import project backup JSON file"
            className="hidden"
            onChange={(e) => void handleImportBackupFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Import Backup
          </button>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all shadow-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close My Projects"
              className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className={compact ? 'flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4' : 'space-y-6'}>
        {/* Feedback Banner */}
        {feedback && (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border text-xs leading-relaxed ${
              feedback.kind === 'error'
                ? 'bg-rose-500/12 border-rose-400/30 text-rose-200'
                : feedback.kind === 'success'
                ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-200'
                : 'bg-white/[0.04] border-white/[0.1] text-slate-200'
            }`}
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              {feedback.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {feedback.openProject && (
                <button
                  type="button"
                  onClick={() => onOpenProject(feedback.openProject!)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Open Project
                </button>
              )}
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss notification"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Search, Sort & Local Storage Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-stretch">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by project name, video title, font, or captions..."
                aria-label="Search saved projects"
                className="w-full min-h-[42px] pl-9 pr-9 py-2 rounded-lg bg-[#12141E] border border-white/[0.09] text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear project search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Sort projects"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProjectSortMode)}
              className="min-h-[42px] rounded-lg bg-[#12141E] border border-white/[0.09] px-3 py-2 text-xs sm:text-sm text-slate-200 focus:border-indigo-400 focus:outline-none"
            >
              <option value="updatedAt">Sort: Recently Edited</option>
              <option value="createdAt">Sort: Recently Created</option>
              <option value="name">Sort: Name (A–Z)</option>
            </select>
          </div>

          {/* Local Storage & Delete All Summary */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 px-3.5 py-2 rounded-lg bg-[#12141E] border border-white/[0.08] text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <HardDrive className="w-4 h-4 text-indigo-300 shrink-0" />
              <div className="min-w-0">
                <p className="text-slate-200 font-mono tabular-nums truncate">
                  {storageInfo?.supported && storageInfo.usageBytes !== null
                    ? `${formatStorageBytes(storageInfo.usageBytes)}${
                        storageInfo.quotaBytes
                          ? ` / ${formatStorageBytes(storageInfo.quotaBytes)}`
                          : ''
                      } used`
                    : `${formatStorageBytes(storageInfo?.approxProjectsBytes ?? 0)} in ${
                        storageInfo?.projectCount ?? projects.length
                      } projects`}
                </p>
                {storageInfo?.supported &&
                  storageInfo.percentUsed !== null &&
                  storageInfo.quotaBytes !== null && (
                    <div className="w-28 h-1 rounded-full bg-white/10 overflow-hidden mt-1">
                      <div
                        className={`h-full rounded-full ${
                          storageInfo.percentUsed > 80 ? 'bg-rose-400' : 'bg-indigo-400'
                        }`}
                        style={{ width: `${Math.max(2, storageInfo.percentUsed)}%` }}
                      />
                    </div>
                  )}
              </div>
            </div>

            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmDeleteAllOpen(true)}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium text-rose-300 hover:bg-rose-500/12 border border-rose-500/20 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete All
              </button>
            )}
          </div>
        </div>

        {/* Privacy Notice Line (quiet unboxed text) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
            100% On-Device Storage
          </span>
          <span aria-hidden="true">·</span>
          <span>Videos stay on your device and are never uploaded or embedded in JSON backups.</span>
        </div>

        {/* Project Grid / Loading / Empty State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-xl bg-[#12141E] border border-white/[0.06] overflow-hidden animate-pulse"
              >
                <div className="h-36 bg-white/[0.04]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 w-2/3 rounded bg-white/[0.08]" />
                  <div className="h-3 w-1/2 rounded bg-white/[0.05]" />
                  <div className="h-9 w-full rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-2xl bg-[#12141E] border border-white/[0.08] py-14 px-6 text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-xl bg-indigo-500/12 border border-indigo-400/20 flex items-center justify-center">
              <FolderOpen className="w-6 h-6 text-indigo-300" />
            </div>
            <h3 className="text-base font-semibold text-white">
              {searchQuery ? 'No matching projects found' : 'No saved local projects yet'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
              {searchQuery
                ? 'Try a different keyword or clear the search box to see all projects saved on this device.'
                : 'Start a new caption project or import a previously exported I Love Captions .json backup. Your edits auto-save locally as you work.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white transition-colors"
                >
                  Clear Search
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onCreateNewProject}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 text-xs font-semibold text-white transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Create First Project
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-slate-200 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    Import Backup (.json)
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((proj) => {
              const isCurrent = Boolean(activeProjectId && activeProjectId === proj.id);
              const isRenaming = renamingId === proj.id;
              const statusMeta = STATUS_LABELS[proj.status] ?? STATUS_LABELS.draft;
              const ratioLabel =
                proj.exportConfig.aspectRatio === 'original'
                  ? 'Original'
                  : proj.exportConfig.aspectRatio === 'custom'
                  ? `${proj.exportConfig.customWidth}×${proj.exportConfig.customHeight}`
                  : proj.exportConfig.aspectRatio;

              return (
                <article
                  key={proj.id}
                  className={`flex flex-col rounded-xl bg-[#12141E] border overflow-hidden transition-colors ${
                    isCurrent
                      ? 'border-indigo-400/70'
                      : 'border-white/[0.08] hover:border-white/[0.18]'
                  }`}
                >
                  {/* Thumbnail Area (clickable to open project) */}
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj)}
                    className="relative h-36 w-full bg-[#090B10] border-b border-white/[0.06] overflow-hidden text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400"
                  >
                    {proj.videoMeta?.thumbnailDataUrl ? (
                      <img
                        src={proj.videoMeta.thumbnailDataUrl}
                        alt={`Thumbnail preview for ${proj.name}`}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-[1.02] transition-all duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center px-4 text-center bg-gradient-to-br from-[#131726] via-[#0E1019] to-[#090A0F]">
                        <Film className="w-6 h-6 text-slate-600 mb-2" />
                        <p className="text-xs font-medium text-slate-400 truncate max-w-full">
                          {proj.videoMeta?.name || 'No video linked yet'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {proj.style.fontFamily} · {ratioLabel}
                        </p>
                      </div>
                    )}

                    {/* Bottom measured scrim showing duration + aspect ratio */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-200">
                      <span className="truncate">{ratioLabel}</span>
                      {proj.videoMeta && proj.videoMeta.duration > 0 && (
                        <span>{formatDuration(proj.videoMeta.duration)}</span>
                      )}
                    </div>
                  </button>

                  {/* Card Body */}
                  <div className="flex-1 flex flex-col p-3.5 space-y-3">
                    <div className="min-w-0">
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleCommitRename(proj.id);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            aria-label="New project name"
                            className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0B0C10] border border-indigo-400 text-xs text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Save project name"
                            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            aria-label="Cancel rename"
                            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <h3 className="text-sm font-semibold text-white truncate">
                          {proj.name}
                        </h3>
                      )}

                      {/* Unboxed Metadata Line (status · last edited · captions) */}
                      <div className="mt-1.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                        <span className={`font-medium ${statusMeta.colorClass}`}>
                          {statusMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatEditedDate(proj.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {proj.segments.length} {proj.segments.length === 1 ? 'caption' : 'captions'}
                        </span>
                        {isCurrent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-indigo-300 font-medium">Open now</span>
                          </>
                        )}
                      </div>

                      {proj.videoMeta?.name && (
                        <p className="mt-1 text-[11px] text-slate-500 truncate">
                          Video: {proj.videoMeta.name}
                        </p>
                      )}
                    </div>

                    {/* Card Action Row (touch-friendly >= 40px buttons) */}
                    <div className="mt-auto pt-2 border-t border-white/[0.06] flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-xs font-semibold text-indigo-100 transition-colors whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Open
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartRename(proj)}
                        title="Rename project"
                        aria-label={`Rename ${proj.name}`}
                        className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDuplicate(proj)}
                        title="Duplicate project"
                        aria-label={`Duplicate ${proj.name}`}
                        className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportBackup(proj)}
                        title="Export project JSON backup"
                        aria-label={`Export JSON backup for ${proj.name}`}
                        className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(proj)}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg bg-white/[0.04] hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Single Project Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete project"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-[2px]"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#131622] border border-white/[0.12] p-5 pb-safe-3 sm:pb-5 shadow-2xl space-y-4 cf-sheet-enter sm:animate-none"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-white">Delete project permanently?</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                This will remove{' '}
                <strong className="text-white break-words">&ldquo;{deleteTarget.name}&rdquo;</strong> (
                {deleteTarget.segments.length} captions) from local browser storage. Your original
                video file on disk will not be touched.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs sm:text-sm font-medium text-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteOne()}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Projects Confirmation Modal */}
      {confirmDeleteAllOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete all local projects"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-[2px]"
          onClick={() => setConfirmDeleteAllOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[#131622] border border-white/[0.12] p-5 pb-safe-3 sm:pb-5 shadow-2xl space-y-4 cf-sheet-enter sm:animate-none"
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-semibold text-white">
                Delete all {projects.length} local projects?
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                This clears every saved caption project from this browser&apos;s IndexedDB storage.
                Export JSON backups first if you want to keep a copy. Your original video files on
                your device remain untouched.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteAllOpen(false)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs sm:text-sm font-medium text-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteAll()}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                Delete All Projects
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
