import React, { useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Film,
  Gauge,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ASPECT_RATIO_OPTIONS, clampEvenDimension, computeTargetDimensions } from '../../data/aspectRatios';
import {
  AudioSettings,
  CaptionSegment,
  ExportAspectRatio,
  ExportConfig,
  ExportProgress,
  SubtitleTrack,
  VideoFramingMode,
  VideoMetadata,
} from '../../types/caption';
import {
  DEFAULT_AUDIO_SETTINGS,
  describeAudioExportPlan,
} from '../../lib/audioProcessor';
import {
  downloadTextFile,
  exportToSRT,
  exportToTXT,
  exportToVTT,
} from '../../lib/subtitles';
import { formatBytes } from '../../lib/audioExtractor';
import { getSegmentTrackId } from '../../lib/timelineEngine';
import {
  detectBrowserExportEnvironment,
  estimateExportFileSize,
  getFormatOptions,
  getFpsOptions,
  getQualityPresetSpec,
  getResolutionOptions,
  QUALITY_PRESETS,
  resolveExportFps,
} from '../../lib/exportCapabilities';

interface ExportPanelProps {
  video: VideoMetadata | null;
  segments: CaptionSegment[];
  tracks: SubtitleTrack[];
  exportConfig: ExportConfig;
  onExportConfigChange: (config: ExportConfig) => void;
  audioSettings?: AudioSettings;
  onChangeAudioSettings?: (
    next: AudioSettings | ((prev: AudioSettings) => AudioSettings),
    options?: { immediate?: boolean; label?: string; groupKey?: string }
  ) => void;
  exportProgress: ExportProgress;
  onStartExport: () => void;
  onCancelExport: () => void;
  onClearExportOutput: () => void;
  onOpenRatioPanel: () => void;
  onOpenAudioPanel?: () => void;
  adjustmentNotice?: string | null;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  video,
  segments,
  tracks,
  exportConfig,
  onExportConfigChange,
  audioSettings = DEFAULT_AUDIO_SETTINGS,
  onChangeAudioSettings,
  exportProgress,
  onStartExport,
  onCancelExport,
  onClearExportOutput,
  onOpenRatioPanel,
  onOpenAudioPanel,
  adjustmentNotice,
}) => {
  const env = useMemo(() => detectBrowserExportEnvironment(), []);

  const resolutionOptions = useMemo(
    () => getResolutionOptions(video, exportConfig, env),
    [video, exportConfig, env]
  );

  const fpsOptions = useMemo(
    () => getFpsOptions(video, exportConfig, env),
    [video, exportConfig, env]
  );

  const formatOptions = useMemo(() => getFormatOptions(env), [env]);

  const fileSizeEstimate = useMemo(
    () => estimateExportFileSize(video, exportConfig, audioSettings),
    [video, exportConfig, audioSettings]
  );

  const audioPlan = useMemo(
    () => describeAudioExportPlan(audioSettings, video?.hasAudio, video?.duration ?? 0),
    [audioSettings, video?.hasAudio, video?.duration]
  );

  const targetDims = useMemo(() => {
    if (!video) return { width: 1920, height: 1080 };
    return computeTargetDimensions(
      video.width,
      video.height,
      exportConfig.resolution,
      exportConfig.aspectRatio,
      exportConfig.customWidth,
      exportConfig.customHeight
    );
  }, [video, exportConfig]);

  const resolvedFps = resolveExportFps(exportConfig.fps, video?.detectedFps);
  const activeQuality = getQualityPresetSpec(exportConfig.quality);

  const visibleSegmentsForExport = useMemo(() => {
    const visibleIds = new Set(tracks.filter((t) => t.visible).map((t) => t.id));
    return segments.filter((s) => visibleIds.has(getSegmentTrackId(s)));
  }, [segments, tracks]);

  const hasHiddenTracks = useMemo(() => tracks.some((t) => !t.visible), [tracks]);

  const isExporting =
    exportProgress.status === 'preparing' ||
    exportProgress.status === 'rendering' ||
    exportProgress.status === 'encoding-mp4';

  const disabledResolutions = useMemo(
    () => resolutionOptions.filter((r) => !r.supported),
    [resolutionOptions]
  );

  const activeFormatOption = formatOptions.find((f) => f.id === exportConfig.format);
  const activeResOption = resolutionOptions.find((r) => r.id === exportConfig.resolution);
  const activeFpsOption = fpsOptions.find((f) => f.id === exportConfig.fps);

  const canStartExport =
    Boolean(video) &&
    !isExporting &&
    Boolean(activeFormatOption?.supported) &&
    Boolean(activeResOption?.supported) &&
    Boolean(activeFpsOption?.supported);

  const baseName = video?.name.replace(/\.[^/.]+$/, '') || 'ilovecaptions-subtitles';

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
      {/* Section A: Local Video Render & Export */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
            <Film className="w-4 h-4 text-indigo-400" />
            Export Captioned Video
          </h2>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300/90">
            <ShieldCheck className="w-3 h-3" />
            100% Local
          </span>
        </div>

        {adjustmentNotice && (
          <div className="flex items-start gap-2 p-2.5 rounded-lg bg-indigo-500/10 border border-indigo-400/25 text-[11px] text-indigo-200 leading-relaxed">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-300" />
            <span>{adjustmentNotice}</span>
          </div>
        )}

        {/* 1. Resolution Selector (480p, 720p, 1080p, 1440p 2K, 2160p 4K, Original) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-slate-300 font-medium">Resolution</label>
            {video && (
              <span className="text-[10px] font-mono tabular-nums text-slate-500">
                Source: {video.width}×{video.height}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {resolutionOptions.map((res) => {
              const selected = exportConfig.resolution === res.id;
              return (
                <button
                  key={res.id}
                  type="button"
                  disabled={isExporting || !res.supported}
                  title={res.reason || `${res.label} (${res.width}×${res.height})`}
                  onClick={() =>
                    onExportConfigChange({ ...exportConfig, resolution: res.id })
                  }
                  className={`text-left py-1.5 px-2.5 rounded-lg border transition-colors ${
                    selected
                      ? 'border-indigo-400 bg-indigo-500/20 text-white'
                      : res.supported
                      ? 'border-white/10 bg-[#171A25] text-slate-300 hover:text-white hover:border-white/20'
                      : 'border-white/[0.05] bg-[#12141C] text-slate-600 cursor-not-allowed opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[11px] truncate">{res.label}</span>
                    {res.recommended && res.supported && (
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-indigo-300">
                        Best
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-slate-400">
                    {res.supported ? `${res.width}×${res.height}` : 'Unavailable'}
                  </div>
                </button>
              );
            })}
          </div>
          {disabledResolutions.length > 0 && (
            <p className="text-[10px] text-slate-500 leading-relaxed">
              Higher tiers ({disabledResolutions.map((r) => r.badge).join(', ')}) are disabled
              because they exceed your source video resolution or available device memory.
            </p>
          )}
        </div>

        {/* 2. Frame Rate Selector (Original, 24, 25, 30, 50, 60 FPS) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-slate-300 font-medium flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-indigo-400" />
              Frame Rate (FPS)
            </label>
            <span className="text-[10px] font-mono tabular-nums text-slate-400">
              {resolvedFps} FPS
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {fpsOptions.map((opt) => {
              const selected = exportConfig.fps === opt.id;
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  disabled={isExporting || !opt.supported}
                  title={opt.reason || opt.label}
                  onClick={() => onExportConfigChange({ ...exportConfig, fps: opt.id })}
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-indigo-400 bg-indigo-500/20 text-white'
                      : opt.supported
                      ? 'border-white/10 bg-[#171A25] text-slate-300 hover:text-white'
                      : 'border-white/[0.05] bg-[#12141C] text-slate-600 cursor-not-allowed opacity-60'
                  }`}
                >
                  {opt.id === 'original' ? 'Original' : `${opt.id} FPS`}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Aspect Ratio & Custom Dimensions */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-slate-300 font-medium">Aspect Ratio</label>
            <button
              type="button"
              disabled={isExporting}
              onClick={onOpenRatioPanel}
              className="text-[11px] text-indigo-300 hover:text-indigo-200 font-medium"
            >
              Visual Picker
            </button>
          </div>
          <select
            aria-label="Export aspect ratio"
            disabled={isExporting}
            value={exportConfig.aspectRatio}
            onChange={(e) =>
              onExportConfigChange({
                ...exportConfig,
                aspectRatio: e.target.value as ExportAspectRatio,
              })
            }
            className="w-full rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none"
          >
            <option value="original">Original Video</option>
            {ASPECT_RATIO_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} — {opt.platform}
              </option>
            ))}
          </select>

          {exportConfig.aspectRatio === 'custom' && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex items-center justify-between gap-1 bg-[#171A25] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px]">
                <span className="text-slate-400">W</span>
                <input
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  disabled={isExporting}
                  value={exportConfig.customWidth}
                  onChange={(e) =>
                    onExportConfigChange({
                      ...exportConfig,
                      customWidth: clampEvenDimension(Number(e.target.value) || 1080, 240, 3840),
                    })
                  }
                  className="w-16 bg-transparent text-right font-mono tabular-nums text-white focus:outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-1 bg-[#171A25] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px]">
                <span className="text-slate-400">H</span>
                <input
                  type="number"
                  min={240}
                  max={3840}
                  step={2}
                  disabled={isExporting}
                  value={exportConfig.customHeight}
                  onChange={(e) =>
                    onExportConfigChange({
                      ...exportConfig,
                      customHeight: clampEvenDimension(Number(e.target.value) || 1920, 240, 3840),
                    })
                  }
                  className="w-16 bg-transparent text-right font-mono tabular-nums text-white focus:outline-none"
                />
              </label>
            </div>
          )}
        </div>

        {/* 4. Format & Framing */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Format</label>
            <select
              aria-label="Export video format"
              disabled={isExporting}
              value={exportConfig.format}
              onChange={(e) =>
                onExportConfigChange({
                  ...exportConfig,
                  format: e.target.value as 'mp4' | 'webm',
                })
              }
              className="w-full rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              {formatOptions.map((fmt) => (
                <option key={fmt.id} value={fmt.id} disabled={!fmt.supported}>
                  {fmt.label}
                  {!fmt.supported ? ' (Unsupported)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Framing</label>
            <select
              aria-label="Video framing mode"
              disabled={isExporting}
              value={exportConfig.fitMode}
              onChange={(e) =>
                onExportConfigChange({
                  ...exportConfig,
                  fitMode: e.target.value as VideoFramingMode,
                })
              }
              className="w-full rounded-lg bg-[#171A25] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
            >
              <option value="cover">Crop to Fill</option>
              <option value="contain-blur">Fit + Blur BG</option>
              <option value="contain-color">Fit + Color Fill</option>
            </select>
          </div>
        </div>

        {activeFormatOption && !activeFormatOption.supported && activeFormatOption.reason && (
          <p className="text-[11px] text-amber-300 leading-relaxed">{activeFormatOption.reason}</p>
        )}

        {/* 5. Quality Selector (High, Balanced, Compact) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-slate-300 font-medium flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Encoding Quality
            </label>
            <span className="text-[10px] font-mono text-slate-400">CRF {activeQuality.crf}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {QUALITY_PRESETS.map((q) => {
              const selected = exportConfig.quality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => onExportConfigChange({ ...exportConfig, quality: q.id })}
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition-colors ${
                    selected
                      ? 'border-indigo-400 bg-indigo-500/20 text-white'
                      : 'border-white/10 bg-[#171A25] text-slate-400 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-500">{activeQuality.description}</p>
        </div>

        {/* 6. Export Audio Mode (Preserve / Adjusted Audio vs Export Without Audio) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-slate-300 font-medium flex items-center gap-1">
              {audioPlan.mode === 'stripped' || audioPlan.mode === 'no-source-audio' ? (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
              )}
              Export Audio
            </label>
            {onOpenAudioPanel && (
              <button
                type="button"
                disabled={isExporting}
                onClick={onOpenAudioPanel}
                className="text-[11px] text-indigo-300 hover:text-indigo-200 font-medium transition-colors"
              >
                Audio Controls
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isExporting || video?.hasAudio === false}
              onClick={() =>
                onChangeAudioSettings?.(
                  (prev) => ({
                    ...prev,
                    originalAudioEnabled: true,
                    muted: false,
                    volume: prev.volume === 0 ? 100 : prev.volume,
                  }),
                  { immediate: true, label: 'Include audio in export' }
                )
              }
              className={`min-h-[34px] py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                audioPlan.mode === 'lossless-original' || audioPlan.mode === 'processed'
                  ? 'border-indigo-400 bg-indigo-500/20 text-white'
                  : 'border-white/10 bg-[#171A25] text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              Include Audio
            </button>
            <button
              type="button"
              disabled={isExporting || video?.hasAudio === false}
              onClick={() =>
                onChangeAudioSettings?.(
                  (prev) => ({
                    ...prev,
                    originalAudioEnabled: false,
                  }),
                  { immediate: true, label: 'Export without audio' }
                )
              }
              className={`min-h-[34px] py-1.5 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                audioPlan.mode === 'stripped'
                  ? 'border-indigo-400 bg-indigo-500/20 text-white'
                  : 'border-white/10 bg-[#171A25] text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              No Audio
            </button>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed">{audioPlan.detailLabel}</p>
        </div>

        {/* Burn Captions Toggle */}
        <label className="flex items-center gap-2 cursor-pointer select-none text-slate-300 pt-0.5">
          <input
            type="checkbox"
            checked={exportConfig.includeCaptions}
            disabled={isExporting}
            onChange={(e) =>
              onExportConfigChange({ ...exportConfig, includeCaptions: e.target.checked })
            }
            className="rounded border-white/20 bg-[#171A25] accent-indigo-500"
          />
          Burn styled animated captions into video
        </label>

        {/* Live Output Spec & Estimated File Size Summary */}
        {video && (
          <div className="p-3 rounded-xl bg-[#161924] border border-white/[0.08] space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-slate-300">
              <span className="text-slate-400">Output Spec</span>
              <span className="font-mono tabular-nums font-medium text-white">
                {targetDims.width}×{targetDims.height} · {resolvedFps} FPS ·{' '}
                {exportConfig.format.toUpperCase()}
              </span>
            </div>
            {fileSizeEstimate && (
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400">Estimated Size</span>
                <span
                  className="font-mono tabular-nums font-medium text-indigo-300"
                  title={`Estimated range ${fileSizeEstimate.formattedRange} at ~${fileSizeEstimate.bitrateLabel}`}
                >
                  {fileSizeEstimate.formattedEstimate} ({fileSizeEstimate.bitrateLabel})
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-slate-300">
              <span className="text-slate-400 shrink-0">Audio Track</span>
              <span className="inline-flex items-center gap-1 text-slate-200 truncate">
                {audioPlan.mode === 'no-source-audio' || audioPlan.mode === 'stripped' ? (
                  <>
                    <VolumeX className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{audioPlan.shortLabel}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span className="truncate">{audioPlan.shortLabel}</span>
                  </>
                )}
              </span>
            </div>
            {activeFormatOption && (
              <p className="text-[10px] text-slate-500 pt-1 border-t border-white/[0.06]">
                Engine: {activeFormatOption.codecSummary}
              </p>
            )}
          </div>
        )}

        {/* Render / Cancel Primary Action */}
        {!isExporting ? (
          <button
            type="button"
            disabled={!canStartExport}
            onClick={onStartExport}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-indigo-500 to-blue-500 hover:from-indigo-400 hover:to-blue-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
          >
            <Film className="w-4 h-4" />
            Export {exportConfig.format.toUpperCase()} Video
          </button>
        ) : (
          <button
            type="button"
            onClick={onCancelExport}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 transition-colors"
          >
            <X className="w-4 h-4" />
            Cancel Render
          </button>
        )}

        {/* Real-Time Export Progress, Download & Error Alternative Card */}
        {exportProgress.status !== 'idle' && (
          <div
            className={`p-3.5 rounded-xl border space-y-2.5 ${
              exportProgress.status === 'error'
                ? 'bg-rose-500/10 border-rose-500/25'
                : exportProgress.status === 'completed'
                ? 'bg-emerald-500/10 border-emerald-500/25'
                : 'bg-[#171A25] border-white/[0.08]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-white">
                {isExporting && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />}
                {exportProgress.status === 'completed' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                {exportProgress.status === 'error' && (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                )}
                {exportProgress.stageLabel ||
                  (exportProgress.status === 'completed'
                    ? 'Video Ready'
                    : exportProgress.status === 'error'
                    ? 'Export Error'
                    : exportProgress.status === 'cancelled'
                    ? 'Export Cancelled'
                    : 'Rendering Video')}
              </span>
              <span className="font-mono tabular-nums text-slate-300">
                {exportProgress.progress}%
              </span>
            </div>

            {(isExporting || exportProgress.status === 'completed') && (
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    exportProgress.status === 'completed'
                      ? 'bg-emerald-400'
                      : 'bg-gradient-to-r from-indigo-500 to-blue-400'
                  }`}
                  style={{ width: `${exportProgress.progress}%` }}
                />
              </div>
            )}

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {exportProgress.error || exportProgress.message}
            </p>

            {/* One-Click Compatible Alternative on Error */}
            {exportProgress.status === 'error' && exportProgress.suggestedAlternative && (
              <button
                type="button"
                onClick={() => {
                  onExportConfigChange({
                    ...exportConfig,
                    ...exportProgress.suggestedAlternative!.patch,
                  });
                  onClearExportOutput();
                }}
                className="w-full py-2 px-3 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-indigo-100 text-[11px] font-semibold transition-colors"
              >
                {exportProgress.suggestedAlternative.label}
              </button>
            )}

            {/* Completed Real Download Button & Metadata */}
            {exportProgress.status === 'completed' && exportProgress.outputUrl && (
              <div className="space-y-2 pt-0.5">
                {exportProgress.outputWidth && exportProgress.outputHeight && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-emerald-200/90">
                    <span>
                      {exportProgress.outputWidth}×{exportProgress.outputHeight}
                    </span>
                    {exportProgress.outputFps && <span>· {exportProgress.outputFps} FPS</span>}
                    <span>
                      ·{' '}
                      {exportProgress.audioSummary ||
                        (exportProgress.audioPreserved ? 'Audio intact' : 'Video only')}
                    </span>
                  </div>
                )}

                <a
                  href={exportProgress.outputUrl}
                  download={exportProgress.outputFilename || 'ilovecaptions-video.mp4'}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download {exportProgress.outputFilename?.endsWith('.mp4') ? 'MP4' : 'WebM'}
                  {exportProgress.outputSizeBytes
                    ? ` (${formatBytes(exportProgress.outputSizeBytes)})`
                    : ''}
                </a>
                <button
                  type="button"
                  onClick={onClearExportOutput}
                  className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-medium text-slate-400 hover:text-slate-200 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] transition-colors"
                >
                  Release Temporary Export Memory
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section B: Subtitle File Export */}
      <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
        <h3 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-indigo-400" />
          Export Subtitle Files
        </h3>
        <p className="text-slate-400 leading-relaxed">
          Download timestamped subtitles for YouTube, Premiere Pro, DaVinci Resolve, or HTML5
          players.
          {hasHiddenTracks && (
            <span className="block text-[11px] text-indigo-300 mt-1">
              Exports visible timeline tracks ({visibleSegmentsForExport.length} of{' '}
              {segments.length} captions).
            </span>
          )}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={visibleSegmentsForExport.length === 0}
            onClick={() =>
              downloadTextFile(
                exportToSRT(visibleSegmentsForExport),
                `${baseName}.srt`,
                'application/x-subrip'
              )
            }
            className="py-2 px-2 rounded-lg bg-[#171A25] hover:bg-[#1E2231] border border-white/10 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            .SRT
          </button>
          <button
            type="button"
            disabled={visibleSegmentsForExport.length === 0}
            onClick={() =>
              downloadTextFile(
                exportToVTT(visibleSegmentsForExport),
                `${baseName}.vtt`,
                'text/vtt'
              )
            }
            className="py-2 px-2 rounded-lg bg-[#171A25] hover:bg-[#1E2231] border border-white/10 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            .VTT
          </button>
          <button
            type="button"
            disabled={visibleSegmentsForExport.length === 0}
            onClick={() =>
              downloadTextFile(
                exportToTXT(visibleSegmentsForExport),
                `${baseName}.txt`,
                'text/plain'
              )
            }
            className="py-2 px-2 rounded-lg bg-[#171A25] hover:bg-[#1E2231] border border-white/10 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            .TXT
          </button>
        </div>
      </div>
    </div>
  );
};
