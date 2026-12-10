import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  HardDrive,
  Languages,
  Loader2,
  Lock,
  Merge,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { getLanguageDisplayName, SUPPORTED_LANGUAGES, WHISPER_MODELS } from '../../data/presets';
import {
  AudioSettings,
  CaptionSegment,
  ExportConfig,
  ExportProgress,
  SubtitleTrack,
  TranscriptionProgress,
  VideoMetadata,
  WhisperModelId,
} from '../../types/caption';
import {
  formatShortTime,
  parseSubtitleFile,
  syncSegmentTextEdit,
  syncSegmentTimingEdit,
} from '../../lib/subtitles';
import { formatBytes, formatDuration, getDeviceResourceHint } from '../../lib/audioExtractor';
import { getSegmentTrackId } from '../../lib/timelineEngine';
import { isApplePlatform } from '../../lib/historyManager';
import {
  formatShortcutTooltip,
  getDefaultShortcutBindings,
  ShortcutBindingMap,
} from '../../lib/keyboardShortcuts';
import { WaveformData } from '../../lib/waveformGenerator';
import { AudioControlsPanel } from './AudioControlsPanel';
import { ExportPanel } from './ExportPanel';

export type LeftPanelTab = 'ai' | 'subtitles' | 'audio' | 'export';

interface SubtitleListPanelProps {
  activeTab: LeftPanelTab;
  onTabChange: (tab: LeftPanelTab) => void;
  video: VideoMetadata | null;
  segments: CaptionSegment[];
  tracks: SubtitleTrack[];
  activeTrackId: string;
  selectedSegmentId: string | null;
  selectedSegmentIds?: string[];
  shortcutBindings?: ShortcutBindingMap;
  focusEditRequest?: { segmentId: string; nonce: number } | null;
  currentTime: number;
  onSelectSegment: (id: string | null) => void;
  onSelectTrack: (trackId: string) => void;
  onSeek: (time: number) => void;
  onUpdateSegment: (id: string, patch: Partial<CaptionSegment>) => void;
  onUpdateWord: (
    segmentId: string,
    wordId: string,
    patch: {
      text?: string;
      start?: number;
      end?: number;
      customColor?: string;
      emphasized?: boolean;
    }
  ) => void;
  onSplitSegment: (segmentId: string, splitWordIndex?: number) => void;
  onMergeWithNext: (segmentId: string) => void;
  onDuplicateSegment: (segmentId: string) => void;
  onMoveSegmentTrack: (segmentId: string, trackId: string) => void;
  onAddSegment: (trackId?: string) => void;
  onDeleteSegment: (id: string) => void;
  onImportSegments: (imported: CaptionSegment[]) => void;
  // Whisper AI
  selectedModel: WhisperModelId;
  onModelChange: (id: WhisperModelId) => void;
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  transcription: TranscriptionProgress;
  onStartTranscription: () => void;
  onPauseTranscription: () => void;
  onResumeTranscription: () => void;
  onCancelTranscription: () => void;
  onReleaseModelMemory: () => void;
  // Audio Controls
  audioSettings: AudioSettings;
  waveform: WaveformData;
  isPlaying: boolean;
  liveOutputLevel: number;
  onChangeAudioSettings: (
    next: AudioSettings | ((prev: AudioSettings) => AudioSettings),
    options?: { immediate?: boolean; label?: string; groupKey?: string }
  ) => void;
  onResetAudio: () => void;
  onTogglePlayPreview: () => void;
  onPreviewFadeIn: () => void;
  onPreviewFadeOut: () => void;
  // Export
  exportConfig: ExportConfig;
  onExportConfigChange: (config: ExportConfig) => void;
  exportProgress: ExportProgress;
  onStartExport: () => void;
  onCancelExport: () => void;
  onClearExportOutput: () => void;
  onOpenRatioPanel: () => void;
  exportAdjustmentNotice?: string | null;
}

const WORD_SWATCHES = ['#FACC15', '#38BDF8', '#22C55E', '#FB7185', '#A78BFA', '#FFFFFF'];

export const SubtitleListPanel: React.FC<SubtitleListPanelProps> = ({
  activeTab,
  onTabChange,
  video,
  segments,
  tracks,
  activeTrackId,
  selectedSegmentId,
  selectedSegmentIds = [],
  shortcutBindings,
  focusEditRequest = null,
  currentTime,
  onSelectSegment,
  onSelectTrack,
  onSeek,
  onUpdateSegment,
  onUpdateWord,
  onSplitSegment,
  onMergeWithNext,
  onDuplicateSegment,
  onMoveSegmentTrack,
  onAddSegment,
  onDeleteSegment,
  onImportSegments,
  selectedModel,
  onModelChange,
  selectedLanguage,
  onLanguageChange,
  transcription,
  onStartTranscription,
  onPauseTranscription,
  onResumeTranscription,
  onCancelTranscription,
  onReleaseModelMemory,
  audioSettings,
  waveform,
  isPlaying,
  liveOutputLevel,
  onChangeAudioSettings,
  onResetAudio,
  onTogglePlayPreview,
  onPreviewFadeIn,
  onPreviewFadeOut,
  exportConfig,
  onExportConfigChange,
  exportProgress,
  onStartExport,
  onCancelExport,
  onClearExportOutput,
  onOpenRatioPanel,
  exportAdjustmentNotice,
}) => {
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const platform: 'mac' | 'win' = useMemo(() => (isApplePlatform() ? 'mac' : 'win'), []);
  const activeBindings = useMemo(
    () => shortcutBindings ?? getDefaultShortcutBindings(),
    [shortcutBindings]
  );
  const selectedIdSet = useMemo(() => {
    const set = new Set<string>(selectedSegmentIds);
    if (selectedSegmentId) set.add(selectedSegmentId);
    return set;
  }, [selectedSegmentId, selectedSegmentIds]);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Focus & scroll to the requested caption editor when triggered by keyboard Enter shortcut
  useEffect(() => {
    if (!focusEditRequest || activeTab !== 'subtitles') return;
    const timer = window.setTimeout(() => {
      const el = textareaRefs.current.get(focusEditRequest.segmentId);
      if (el && !el.disabled) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [focusEditRequest, activeTab]);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [trackFilter, setTrackFilter] = useState<string>('all');

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const filteredSegments = useMemo(() => {
    if (trackFilter === 'all') return segments;
    return segments.filter((s) => getSegmentTrackId(s) === trackFilter);
  }, [segments, trackFilter]);

  const isTranscribing =
    transcription.status === 'extracting-audio' ||
    transcription.status === 'loading-model' ||
    transcription.status === 'transcribing';

  const isPaused = transcription.status === 'paused';

  const currentModelObj = WHISPER_MODELS.find((m) => m.id === selectedModel) ?? WHISPER_MODELS[0];
  const deviceHint = video ? getDeviceResourceHint(video.sizeBytes, video.duration) : null;
  const canResumeTranscription =
    !isTranscribing &&
    (isPaused || transcription.status === 'cancelled') &&
    Boolean(transcription.canResume) &&
    typeof transcription.resumeFromSeconds === 'number' &&
    (isPaused || transcription.resumeFromSeconds > 0);

  const processingModeLabel = (mode?: TranscriptionProgress['processingMode']) => {
    if (mode === 'workerfs-chunked') return 'Zero-Copy Chunked Stream';
    if (mode === 'stream-capture') return 'Incremental Media Stream';
    if (mode === 'direct') return 'Direct Local Decode';
    return null;
  };

  const handleSubtitleFileImport = async (file: File | undefined | null) => {
    if (!file) return;
    setImportFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseSubtitleFile(text);
      if (parsed.length === 0) {
        setImportFeedback({
          type: 'error',
          text: 'No valid SRT or VTT subtitle cues were found in this file.',
        });
        return;
      }
      onImportSegments(parsed);
      setImportFeedback({
        type: 'success',
        text: `Imported ${parsed.length} caption segments from ${file.name}.`,
      });
      onTabChange('subtitles');
    } catch {
      setImportFeedback({
        type: 'error',
        text: 'Failed to read the subtitle file.',
      });
    } finally {
      if (subtitleInputRef.current) subtitleInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#11131B] text-slate-200">
      {/* Hidden SRT/VTT importer */}
      <input
        ref={subtitleInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip,text/plain"
        onChange={(e) => void handleSubtitleFileImport(e.target.files?.[0])}
        className="hidden"
      />

      {/* Left Sidebar Tool Tabs (4 balanced single-line tabs) */}
      <div className="p-2.5 border-b border-white/[0.08]">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0B0C10] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => onTabChange('ai')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'ai'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            AI
          </button>
          <button
            type="button"
            onClick={() => onTabChange('subtitles')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'subtitles'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Subtitles className="w-3.5 h-3.5 shrink-0" />
            Text
            {segments.length > 0 && (
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                {segments.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onTabChange('audio')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'audio'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            Audio
          </button>
          <button
            type="button"
            onClick={() => onTabChange('export')}
            className={`inline-flex items-center justify-center gap-1 min-h-[34px] py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'export'
                ? 'bg-indigo-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Export
          </button>
        </div>
      </div>

      {/* TAB 1: LOCAL AI SPEECH RECOGNITION */}
      {activeTab === 'ai' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
          <div>
            <h2 className="font-display text-sm font-semibold text-white">
              Local Whisper Speech Recognition
            </h2>
            <p className="text-slate-400 mt-1 leading-relaxed">
              Downloads an open-source Whisper WebAssembly model once into your browser cache and
              transcribes speech in 28-second chunks. Your video never leaves your device.
            </p>
          </div>

          {video && deviceHint && (
            <div className="p-3 rounded-xl bg-[#161924] border border-white/[0.08] space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                  <HardDrive className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  {formatBytes(video.sizeBytes)} · {formatDuration(video.duration)} · {video.width}×
                  {video.height}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pipeline:{' '}
                <span className="text-indigo-300 font-medium">
                  {deviceHint.willUseChunkedStreaming
                    ? 'Chunk-Based Streaming (No Full-File RAM Load)'
                    : 'Direct Local Chunk Decode'}
                </span>
              </p>
              {deviceHint.note && (
                <p className="text-[11px] text-slate-400 leading-relaxed pt-0.5">
                  {deviceHint.note}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1.5">Speech Model</label>
              <div className="space-y-2">
                {WHISPER_MODELS.map((model) => {
                  const selected = selectedModel === model.id;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      disabled={isTranscribing}
                      onClick={() => onModelChange(model.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all disabled:opacity-50 ${
                        selected
                          ? 'border-indigo-400 bg-indigo-500/10'
                          : 'border-white/[0.08] bg-[#171A25] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">{model.label}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          {model.sizeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {model.languages} · {model.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-slate-300 font-medium mb-1.5">
                <Languages className="w-3.5 h-3.5 text-indigo-400" />
                Spoken Language
              </label>
              <select
                aria-label="Spoken language"
                disabled={isTranscribing || isPaused}
                value={currentModelObj.multilingual ? selectedLanguage : 'en'}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="w-full rounded-lg bg-[#171A25] border border-white/10 px-3 py-2 text-xs text-white disabled:opacity-60 focus:border-indigo-400 focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
              {!currentModelObj.multilingual && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Selecting any non-English language automatically switches to a multilingual Whisper
                  model (supports Hindi, Telugu, Spanish, Arabic, Japanese, Korean &amp; 90+ more).
                </p>
              )}
            </div>
          </div>

          {/* Primary Transcribe / Pause / Resume / Cancel Controls */}
          <div className="space-y-2">
            {isTranscribing ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={transcription.status === 'loading-model'}
                  onClick={onPauseTranscription}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold text-amber-100 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </button>
                <button
                  type="button"
                  onClick={onCancelTranscription}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            ) : isPaused ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={!video}
                  onClick={onResumeTranscription}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Resume Transcription
                </button>
                <button
                  type="button"
                  onClick={onCancelTranscription}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel &amp; Keep Completed Captions
                </button>
              </div>
            ) : canResumeTranscription ? (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={!video}
                  onClick={onResumeTranscription}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Resume from {formatDuration(transcription.resumeFromSeconds ?? 0)}
                </button>
                <button
                  type="button"
                  disabled={!video}
                  onClick={onStartTranscription}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium text-slate-300 bg-[#171A25] hover:bg-[#1E2231] border border-white/10 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Start Over from 0:00
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!video}
                onClick={onStartTranscription}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <Cpu className="w-4 h-4" />
                Generate AI Captions
              </button>
            )}
          </div>

          {/* Progress & Detected Language Card */}
          {transcription.status !== 'idle' && (
            <div
              className={`p-3.5 rounded-xl border space-y-2 ${
                transcription.status === 'error'
                  ? 'bg-rose-500/10 border-rose-500/25'
                  : transcription.status === 'completed'
                  ? 'bg-emerald-500/10 border-emerald-500/25'
                  : isPaused
                  ? 'bg-amber-500/10 border-amber-400/25'
                  : 'bg-[#171A25] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-white">
                  {isTranscribing && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />}
                  {isPaused && <Pause className="w-3.5 h-3.5 text-amber-300" />}
                  {transcription.status === 'completed' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {transcription.status === 'error' && (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  {transcription.status === 'loading-model'
                    ? 'Loading AI Model'
                    : transcription.status === 'transcribing'
                    ? 'Transcribing Speech'
                    : transcription.status === 'extracting-audio'
                    ? 'Streaming Audio'
                    : isPaused
                    ? 'Paused (Model Ready)'
                    : transcription.status === 'completed'
                    ? 'Transcription Ready'
                    : transcription.status === 'cancelled'
                    ? 'Cancelled'
                    : 'Transcription Unavailable'}
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  {transcription.progress}%
                </span>
              </div>

              {(isTranscribing ||
                transcription.status === 'completed' ||
                canResumeTranscription) && (
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      transcription.status === 'completed'
                        ? 'bg-emerald-400'
                        : isPaused || canResumeTranscription
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-indigo-500 to-blue-400'
                    }`}
                    style={{ width: `${transcription.progress}%` }}
                  />
                </div>
              )}

              <p className="text-[11px] text-slate-300 leading-relaxed">
                {transcription.error || transcription.message}
              </p>

              {/* Real Detected Language & Word Timestamp Precision Readout */}
              {transcription.detectedLanguage && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] pt-0.5">
                  <span className="inline-flex items-center gap-1 text-slate-200 font-medium">
                    <Languages className="w-3 h-3 text-indigo-400" />
                    Language: {getLanguageDisplayName(transcription.detectedLanguage)}
                    {typeof transcription.detectedLanguageConfidence === 'number'
                      ? ` (${transcription.detectedLanguageConfidence}%)`
                      : ''}
                  </span>
                  {transcription.status === 'completed' && (
                    <span className="text-slate-400">
                      ·{' '}
                      {transcription.hasWordTimestamps
                        ? 'Word-level timestamps'
                        : 'Sentence-level timestamps'}
                    </span>
                  )}
                </div>
              )}

              {transcription.chunkInfo && (
                <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Segment {transcription.chunkInfo.current}/{transcription.chunkInfo.total}
                  {typeof transcription.chunkInfo.processedSeconds === 'number' &&
                  typeof transcription.chunkInfo.totalSeconds === 'number'
                    ? ` · ${formatDuration(transcription.chunkInfo.processedSeconds)} / ${formatDuration(transcription.chunkInfo.totalSeconds)}`
                    : ''}
                </p>
              )}

              {processingModeLabel(transcription.processingMode) && (
                <p className="text-[11px] text-indigo-300/90">
                  Mode: {processingModeLabel(transcription.processingMode)}
                </p>
              )}

              {transcription.fileProgress && transcription.status === 'loading-model' && (
                <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {transcription.fileProgress.loadedMB} MB / {transcription.fileProgress.totalMB} MB
                </p>
              )}

              {transcription.modelLoaded && !isTranscribing && !isPaused && (
                <button
                  type="button"
                  onClick={onReleaseModelMemory}
                  className="w-full mt-1 py-1.5 px-2.5 rounded-lg text-[11px] font-medium text-slate-400 hover:text-slate-200 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] transition-colors"
                >
                  Release AI Model Memory
                </button>
              )}

              {transcription.status === 'error' && (
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => subtitleInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import SRT / VTT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAddSegment();
                      onTabChange('subtitles');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Manually
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Direct Subtitle Import Shortcut */}
          <div className="pt-3 border-t border-white/[0.06] space-y-2">
            <p className="text-slate-400 font-medium">Already have a subtitle file?</p>
            <button
              type="button"
              onClick={() => subtitleInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#171A25] hover:bg-[#1E2231] border border-white/10 text-slate-200 font-medium transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Existing SRT or VTT
            </button>
            {importFeedback && (
              <p
                className={`text-[11px] ${
                  importFeedback.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {importFeedback.text}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUBTITLE SEGMENTS & INDIVIDUAL WORD EDITOR */}
      {activeTab === 'subtitles' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3 py-2.5 border-b border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onAddSegment(trackFilter === 'all' ? activeTrackId : trackFilter)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Caption
              </button>
              <button
                type="button"
                onClick={() => subtitleInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import SRT/VTT
              </button>
            </div>

            {/* Multi-Track Filter Bar */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setTrackFilter('all')}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  trackFilter === 'all'
                    ? 'bg-white/12 text-white'
                    : 'text-slate-400 hover:text-white bg-white/[0.03]'
                }`}
              >
                All ({segments.length})
              </button>
              {tracks.map((tr) => {
                const count = segments.filter((s) => getSegmentTrackId(s) === tr.id).length;
                const active = trackFilter === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setTrackFilter(tr.id);
                      onSelectTrack(tr.id);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/12 text-white'
                        : 'text-slate-400 hover:text-white bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tr.color, opacity: tr.visible ? 1 : 0.35 }}
                    />
                    {tr.shortName}
                    {count > 0 && <span className="font-mono text-[10px] opacity-75">({count})</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {filteredSegments.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-3">
                <Subtitles className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-medium text-slate-200">
                  {segments.length === 0
                    ? 'No captions yet'
                    : `No captions on ${trackMap.get(trackFilter)?.name ?? 'this track'}`}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {segments.length === 0
                    ? 'Run local AI speech recognition in the AI Audio tab, import an existing SRT/VTT file, or click Add Caption to start typing.'
                    : 'Add a caption directly onto this track or drag blocks from another track on the timeline below.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {segments.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onTabChange('ai')}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-500 hover:bg-indigo-400 transition-colors"
                    >
                      Auto Transcribe
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddSegment(trackFilter === 'all' ? activeTrackId : trackFilter)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 transition-colors"
                  >
                    Add Manually
                  </button>
                </div>
              </div>
            ) : (
              filteredSegments.map((seg, idx) => {
                const isActiveNow = currentTime >= seg.start && currentTime <= seg.end;
                const isSelected = selectedIdSet.has(seg.id);
                const segTrackId = getSegmentTrackId(seg);
                const segTrack = trackMap.get(segTrackId) ?? tracks[0];
                const isLocked = Boolean(segTrack?.locked);

                const sameTrackSiblings = segments
                  .filter((s) => getSegmentTrackId(s) === segTrackId)
                  .sort((a, b) => a.start - b.start);
                const posInTrack = sameTrackSiblings.findIndex((s) => s.id === seg.id);
                const hasNextOnSameTrack =
                  posInTrack !== -1 && posInTrack < sameTrackSiblings.length - 1;

                return (
                  <div
                    key={seg.id}
                    onClick={() => onSelectSegment(seg.id)}
                    className={`rounded-xl p-3 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-500/10'
                        : isActiveNow
                        ? 'border-blue-400/50 bg-[#181C29]'
                        : 'border-white/[0.07] bg-[#161924] hover:border-white/[0.15]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSeek(seg.start);
                          onSelectSegment(seg.id);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-indigo-300 hover:text-indigo-200 truncate"
                        title="Jump playhead to this caption"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: segTrack?.color || '#6366F1' }}
                        />
                        #{idx + 1} · {formatShortTime(seg.start)} – {formatShortTime(seg.end)}
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {isLocked && (
                          <span
                            title="Track is locked"
                            className="p-1 text-amber-400"
                          >
                            <Lock className="w-3 h-3" />
                          </span>
                        )}
                        {!isLocked && (
                          <>
                            <button
                              type="button"
                              title={formatShortcutTooltip(
                                'Duplicate caption',
                                activeBindings.duplicateCaption,
                                platform
                              )}
                              aria-label={`Duplicate caption ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateSegment(seg.id);
                              }}
                              className="p-1 rounded text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {seg.words.length >= 2 && (
                              <button
                                type="button"
                                title={formatShortcutTooltip(
                                  'Split subtitle into two segments',
                                  activeBindings.splitCaption,
                                  platform
                                )}
                                aria-label={`Split caption ${idx + 1}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSplitSegment(seg.id);
                                }}
                                className="p-1 rounded text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {hasNextOnSameTrack && (
                              <button
                                type="button"
                                title={formatShortcutTooltip(
                                  'Merge with next subtitle on same track',
                                  activeBindings.mergeCaption,
                                  platform
                                )}
                                aria-label={`Merge caption ${idx + 1} with next`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMergeWithNext(seg.id);
                                }}
                                className="p-1 rounded text-slate-400 hover:text-indigo-300 hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition-colors"
                              >
                                <Merge className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title={formatShortcutTooltip(
                                'Delete subtitle',
                                activeBindings.deleteCaption,
                                platform
                              )}
                              aria-label={`Delete caption ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteSegment(seg.id);
                              }}
                              className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <textarea
                      ref={(el) => {
                        if (el) textareaRefs.current.set(seg.id, el);
                        else textareaRefs.current.delete(seg.id);
                      }}
                      aria-label={`Caption ${idx + 1} text`}
                      rows={2}
                      disabled={isLocked}
                      value={seg.text}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      onChange={(e) => {
                        onUpdateSegment(seg.id, syncSegmentTextEdit(seg, e.target.value));
                      }}
                      className="w-full rounded-lg bg-[#0D0F16] border border-white/[0.08] px-2.5 py-1.5 text-xs text-white disabled:opacity-55 focus:border-indigo-400 focus:outline-none resize-none leading-relaxed"
                    />

                    {/* Track Switcher + Start / End Timing Controls */}
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      <select
                        aria-label={`Track for caption ${idx + 1}`}
                        disabled={isLocked}
                        value={segTrackId}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onMoveSegmentTrack(seg.id, e.target.value)}
                        className="rounded-md bg-[#0D0F16] border border-white/[0.06] px-1.5 py-1 text-[10px] text-slate-300 disabled:opacity-50 focus:border-indigo-400 focus:outline-none"
                      >
                        {tracks.map((tr) => (
                          <option key={tr.id} value={tr.id} disabled={tr.locked}>
                            {tr.shortName}
                          </option>
                        ))}
                      </select>

                      <label className="flex items-center justify-between gap-1 bg-[#0D0F16] border border-white/[0.06] rounded-md px-1.5 py-1 text-[10px]">
                        <span className="text-slate-500">In</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          disabled={isLocked}
                          max={Math.max(0, seg.end - 0.1)}
                          value={Number(seg.start.toFixed(2))}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            const nextEnd = Math.max(val + 0.2, seg.end);
                            onUpdateSegment(seg.id, syncSegmentTimingEdit(seg, val, nextEnd));
                          }}
                          className="w-12 bg-transparent text-right font-mono tabular-nums text-slate-200 disabled:opacity-50 focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-1 bg-[#0D0F16] border border-white/[0.06] rounded-md px-1.5 py-1 text-[10px]">
                        <span className="text-slate-500">Out</span>
                        <input
                          type="number"
                          step={0.1}
                          disabled={isLocked}
                          min={seg.start + 0.1}
                          value={Number(seg.end.toFixed(2))}
                          onChange={(e) => {
                            const val = Math.max(
                              seg.start + 0.1,
                              Number(e.target.value) || seg.start + 0.5
                            );
                            onUpdateSegment(seg.id, syncSegmentTimingEdit(seg, seg.start, val));
                          }}
                          className="w-12 bg-transparent text-right font-mono tabular-nums text-slate-200 disabled:opacity-50 focus:outline-none"
                        />
                      </label>
                    </div>

                    {/* Individual Word Editor (Text, Word Timing, Split, Color, Emphasis) */}
                    {isSelected && !isLocked && seg.words.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-white/[0.06] space-y-2">
                        <p className="text-[11px] text-slate-400">
                          Click any word to edit text, timing, split, or highlight:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {seg.words.map((word) => {
                            const isWordSelected = editingWordId === word.id;
                            const isWordSpokenNow =
                              seg.hasWordTimestamps &&
                              currentTime >= word.start &&
                              currentTime <= word.end;
                            return (
                              <button
                                key={word.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingWordId(isWordSelected ? null : word.id);
                                  if (seg.hasWordTimestamps) {
                                    onSeek(word.start);
                                  }
                                }}
                                style={{
                                  color: word.customColor || undefined,
                                }}
                                className={`px-2 py-0.5 rounded text-[11px] border transition-colors ${
                                  isWordSelected
                                    ? 'border-indigo-400 bg-indigo-500/20 text-white'
                                    : isWordSpokenNow
                                    ? 'border-blue-400/70 bg-blue-500/20 text-white'
                                    : word.emphasized
                                    ? 'border-amber-400/50 bg-amber-500/10 text-amber-200'
                                    : 'border-white/10 bg-[#0D0F16] text-slate-300 hover:border-white/25'
                                }`}
                              >
                                {word.text}
                              </button>
                            );
                          })}
                        </div>

                        {editingWordId &&
                          seg.words.some((w) => w.id === editingWordId) &&
                          (() => {
                            const wordIdx = seg.words.findIndex((w) => w.id === editingWordId);
                            const activeWord = seg.words[wordIdx];
                            if (!activeWord) return null;
                            return (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="space-y-2 p-2.5 rounded-lg bg-[#0D0F16] border border-white/10"
                              >
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    aria-label="Edit selected word"
                                    value={activeWord.text}
                                    onChange={(e) =>
                                      onUpdateWord(seg.id, activeWord.id, { text: e.target.value })
                                    }
                                    className="flex-1 min-w-0 rounded-md bg-[#161924] border border-white/10 px-2 py-1 text-xs text-white focus:border-indigo-400 focus:outline-none"
                                  />
                                  {wordIdx > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSplitSegment(seg.id, wordIdx);
                                        setEditingWordId(null);
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 whitespace-nowrap"
                                    >
                                      <Scissors className="w-3 h-3" />
                                      Split here
                                    </button>
                                  )}
                                </div>

                                {seg.hasWordTimestamps && (
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <label className="flex items-center justify-between gap-1 bg-[#161924] border border-white/[0.06] rounded px-2 py-1 text-[10px]">
                                      <span className="text-slate-500">Word In</span>
                                      <input
                                        type="number"
                                        step={0.05}
                                        min={0}
                                        value={Number(activeWord.start.toFixed(2))}
                                        onChange={(e) => {
                                          const v = Math.max(0, Number(e.target.value) || 0);
                                          onUpdateWord(seg.id, activeWord.id, {
                                            start: v,
                                            end: Math.max(v + 0.05, activeWord.end),
                                          });
                                        }}
                                        className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none"
                                      />
                                    </label>
                                    <label className="flex items-center justify-between gap-1 bg-[#161924] border border-white/[0.06] rounded px-2 py-1 text-[10px]">
                                      <span className="text-slate-500">Word Out</span>
                                      <input
                                        type="number"
                                        step={0.05}
                                        min={activeWord.start + 0.05}
                                        value={Number(activeWord.end.toFixed(2))}
                                        onChange={(e) => {
                                          const v = Math.max(
                                            activeWord.start + 0.05,
                                            Number(e.target.value) || activeWord.start + 0.1
                                          );
                                          onUpdateWord(seg.id, activeWord.id, { end: v });
                                        }}
                                        className="w-14 bg-transparent text-right font-mono tabular-nums text-slate-200 focus:outline-none"
                                      />
                                    </label>
                                  </div>
                                )}

                                <div className="flex items-center flex-wrap gap-1.5">
                                  {WORD_SWATCHES.map((swatch) => (
                                    <button
                                      key={swatch}
                                      type="button"
                                      aria-label={`Set word color ${swatch}`}
                                      onClick={() =>
                                        onUpdateWord(seg.id, activeWord.id, { customColor: swatch })
                                      }
                                      style={{ backgroundColor: swatch }}
                                      className="w-5 h-5 rounded-full border border-white/30 hover:scale-110 transition-transform"
                                    />
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateWord(seg.id, activeWord.id, {
                                        emphasized: !activeWord.emphasized,
                                      })
                                    }
                                    className="px-2 py-0.5 rounded text-[11px] bg-white/10 hover:bg-white/15 text-white"
                                  >
                                    Toggle Highlight
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateWord(seg.id, activeWord.id, {
                                        customColor: undefined,
                                        emphasized: false,
                                      })
                                    }
                                    className="px-2 py-0.5 rounded text-[11px] text-slate-400 hover:text-white"
                                  >
                                    Reset
                                  </button>
                                </div>
                              </div>
                            );
                          })()}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PROFESSIONAL AUDIO CONTROLS */}
      {activeTab === 'audio' && (
        <AudioControlsPanel
          video={video}
          audioSettings={audioSettings}
          waveform={waveform}
          currentTime={currentTime}
          isPlaying={isPlaying}
          liveOutputLevel={liveOutputLevel}
          onChangeAudioSettings={onChangeAudioSettings}
          onResetAudio={onResetAudio}
          onTogglePlayPreview={onTogglePlayPreview}
          onPreviewFadeIn={onPreviewFadeIn}
          onPreviewFadeOut={onPreviewFadeOut}
          onOpenExportTab={() => onTabChange('export')}
        />
      )}

      {/* TAB 4: PROFESSIONAL LOCAL VIDEO & SUBTITLE EXPORT */}
      {activeTab === 'export' && (
        <ExportPanel
          video={video}
          segments={segments}
          tracks={tracks}
          exportConfig={exportConfig}
          onExportConfigChange={onExportConfigChange}
          audioSettings={audioSettings}
          onChangeAudioSettings={onChangeAudioSettings}
          exportProgress={exportProgress}
          onStartExport={onStartExport}
          onCancelExport={onCancelExport}
          onClearExportOutput={onClearExportOutput}
          onOpenRatioPanel={onOpenRatioPanel}
          onOpenAudioPanel={() => onTabChange('audio')}
          adjustmentNotice={exportAdjustmentNotice}
        />
      )}
    </div>
  );
};
