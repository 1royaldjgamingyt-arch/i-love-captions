import React, { useMemo } from 'react';
import {
  AlertCircle,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AudioSettings, VideoMetadata } from '../../types/caption';
import {
  computeEffectiveGainAtTime,
  describeAudioExportPlan,
  formatVolumeDecibels,
  isOriginalAudioUnmodified,
  MAX_AUDIO_VOLUME,
  MAX_FADE_DURATION,
  MIN_AUDIO_VOLUME,
  MIN_FADE_DURATION,
  resolveEffectiveFades,
} from '../../lib/audioProcessor';
import { formatDuration } from '../../lib/audioExtractor';
import { formatShortTime } from '../../lib/subtitles';
import { WaveformData } from '../../lib/waveformGenerator';

interface AudioControlsPanelProps {
  video: VideoMetadata | null;
  audioSettings: AudioSettings;
  waveform: WaveformData;
  currentTime: number;
  isPlaying: boolean;
  liveOutputLevel: number; // 0 to 1 from Web Audio AnalyserNode
  onChangeAudioSettings: (
    next: AudioSettings | ((prev: AudioSettings) => AudioSettings),
    options?: { immediate?: boolean; label?: string; groupKey?: string }
  ) => void;
  onResetAudio: () => void;
  onTogglePlayPreview: () => void;
  onPreviewFadeIn: () => void;
  onPreviewFadeOut: () => void;
  onOpenExportTab: () => void;
}

const VOLUME_QUICK_PRESETS = [0, 50, 100, 150, 200];

export const AudioControlsPanel: React.FC<AudioControlsPanelProps> = ({
  video,
  audioSettings,
  waveform,
  currentTime,
  isPlaying,
  liveOutputLevel,
  onChangeAudioSettings,
  onResetAudio,
  onTogglePlayPreview,
  onPreviewFadeIn,
  onPreviewFadeOut,
  onOpenExportTab,
}) => {
  const duration = Math.max(0, video?.duration ?? waveform.duration ?? 0);
  const sourceHasNoAudio = video?.hasAudio === false;
  const audioDisabled = sourceHasNoAudio || !audioSettings.originalAudioEnabled;
  const isUnmodified = isOriginalAudioUnmodified(audioSettings);

  const maxFadeSlider = useMemo(() => {
    if (duration <= 0.5) return 5;
    return Number(Math.max(0.5, Math.min(MAX_FADE_DURATION, Math.floor(duration * 10) / 10)).toFixed(1));
  }, [duration]);

  const effectiveFades = useMemo(
    () => resolveEffectiveFades(audioSettings, duration),
    [audioSettings, duration]
  );

  const fadesWereClamped = useMemo(() => {
    if (duration <= 0.5) return false;
    const requestedIn = audioSettings.fadeInEnabled ? audioSettings.fadeInDuration : 0;
    const requestedOut = audioSettings.fadeOutEnabled ? audioSettings.fadeOutDuration : 0;
    return requestedIn + requestedOut > duration + 0.05;
  }, [audioSettings, duration]);

  const currentGainNow = useMemo(
    () => computeEffectiveGainAtTime(currentTime, duration, audioSettings),
    [audioSettings, currentTime, duration]
  );

  const exportPlan = useMemo(
    () => describeAudioExportPlan(audioSettings, video?.hasAudio, duration),
    [audioSettings, video?.hasAudio, duration]
  );

  const effectiveVolumeDisplay = audioSettings.muted || !audioSettings.originalAudioEnabled
    ? 0
    : audioSettings.volume;
  const dbLabel = formatVolumeDecibels(
    audioSettings.originalAudioEnabled ? audioSettings.volume : 0,
    audioSettings.muted || !audioSettings.originalAudioEnabled
  );

  const isBoosted =
    !audioDisabled && !audioSettings.muted && audioSettings.volume > 100;

  const meterPercent = isPlaying && !audioDisabled && !audioSettings.muted && audioSettings.volume > 0
    ? Math.min(100, Math.round(liveOutputLevel * 100))
    : 0;

  const handleVolumeSlider = (val: number) => {
    const clamped = Math.round(Math.max(MIN_AUDIO_VOLUME, Math.min(MAX_AUDIO_VOLUME, val)));
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        volume: clamped,
        muted: clamped === 0,
        originalAudioEnabled: clamped > 0 ? true : prev.originalAudioEnabled,
      }),
      { immediate: false, label: 'Adjust audio volume', groupKey: 'audio:volume' }
    );
  };

  const handleVolumePreset = (presetVal: number) => {
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        volume: presetVal,
        muted: presetVal === 0,
        originalAudioEnabled: presetVal > 0 ? true : prev.originalAudioEnabled,
      }),
      { immediate: true, label: `Set volume to ${presetVal}%` }
    );
  };

  const handleToggleMute = () => {
    onChangeAudioSettings(
      (prev) => {
        if (prev.muted || prev.volume === 0) {
          return {
            ...prev,
            muted: false,
            volume: prev.volume === 0 ? 100 : prev.volume,
          };
        }
        return {
          ...prev,
          muted: true,
        };
      },
      { immediate: true, label: audioSettings.muted || audioSettings.volume === 0 ? 'Unmute audio' : 'Mute audio' }
    );
  };

  const handleToggleOriginalAudio = () => {
    const nextEnabled = !audioSettings.originalAudioEnabled;
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        originalAudioEnabled: nextEnabled,
      }),
      {
        immediate: true,
        label: nextEnabled ? 'Enable original audio' : 'Disable original audio',
      }
    );
  };

  const handleToggleFadeIn = () => {
    const nextEnabled = !audioSettings.fadeInEnabled;
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        fadeInEnabled: nextEnabled,
        fadeInDuration: Math.min(prev.fadeInDuration, maxFadeSlider),
      }),
      { immediate: true, label: nextEnabled ? 'Enable audio fade-in' : 'Disable audio fade-in' }
    );
  };

  const handleToggleFadeOut = () => {
    const nextEnabled = !audioSettings.fadeOutEnabled;
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        fadeOutEnabled: nextEnabled,
        fadeOutDuration: Math.min(prev.fadeOutDuration, maxFadeSlider),
      }),
      { immediate: true, label: nextEnabled ? 'Enable audio fade-out' : 'Disable audio fade-out' }
    );
  };

  const handleFadeInDuration = (val: number) => {
    const clamped = Number(Math.max(MIN_FADE_DURATION, Math.min(maxFadeSlider, val)).toFixed(1));
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        fadeInEnabled: true,
        fadeInDuration: clamped,
      }),
      { immediate: false, label: 'Adjust fade-in duration', groupKey: 'audio:fadeIn' }
    );
  };

  const handleFadeOutDuration = (val: number) => {
    const clamped = Number(Math.max(MIN_FADE_DURATION, Math.min(maxFadeSlider, val)).toFixed(1));
    onChangeAudioSettings(
      (prev) => ({
        ...prev,
        fadeOutEnabled: true,
        fadeOutDuration: clamped,
      }),
      { immediate: false, label: 'Adjust fade-out duration', groupKey: 'audio:fadeOut' }
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
      {/* Header & Reset */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
          <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
          Audio Controls
        </h2>
        <button
          type="button"
          disabled={isUnmodified || sourceHasNoAudio}
          onClick={onResetAudio}
          title="Reset volume, mute, original audio, and fades to original defaults"
          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Audio
        </button>
      </div>

      {/* Silent / Missing Audio Track Notice */}
      {sourceHasNoAudio && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-100 leading-relaxed"
        >
          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[11px]">No audio track detected</p>
            <p className="text-[11px] text-amber-200/80">
              This video file does not contain an audio stream. Audio controls are disabled and
              your export will be saved cleanly as a video-only file.
            </p>
          </div>
        </div>
      )}

      {/* Clean Unboxed Audio Track Metadata & Real-Time Output Meter */}
      {video && (
        <div className="space-y-2 pb-3 border-b border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
            <span className="font-mono tabular-nums text-slate-200">
              Duration {formatDuration(duration)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {sourceHasNoAudio
                ? 'Silent video'
                : waveform.status === 'ready'
                ? 'Waveform synced'
                : waveform.status === 'generating'
                ? `Analyzing waveform ${waveform.progress}%`
                : 'Original track'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Live {Math.round(currentGainNow * 100)}%
            </span>
          </div>

          {/* Real-time Web Audio Output Meter (strictly zero fake animation when paused) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>Output Level</span>
              <span className="font-mono tabular-nums text-slate-400">
                {formatShortTime(currentTime)} / {formatShortTime(duration)}
              </span>
            </div>
            <div
              aria-label="Live audio output level meter"
              className="h-2 rounded-full bg-[#090B10] border border-white/[0.06] overflow-hidden"
            >
              <div
                className={`h-full transition-[width] duration-75 ${
                  isBoosted && meterPercent > 78
                    ? 'bg-gradient-to-r from-indigo-400 via-amber-400 to-rose-400'
                    : 'bg-gradient-to-r from-indigo-500 to-emerald-400'
                }`}
                style={{ width: `${meterPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 1. Original Audio Toggle (Preserve vs Export Without Audio) */}
      <div className="flex items-center justify-between gap-3 py-1">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white">Original Video Audio</p>
          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
            {audioSettings.originalAudioEnabled
              ? 'Included in preview and exported video'
              : 'Muted in preview — export without audio'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={audioSettings.originalAudioEnabled && !sourceHasNoAudio}
          aria-label="Toggle original video audio"
          disabled={sourceHasNoAudio}
          onClick={handleToggleOriginalAudio}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed ${
            audioSettings.originalAudioEnabled && !sourceHasNoAudio
              ? 'bg-indigo-500 border-indigo-400'
              : 'bg-[#171A25] border-white/15'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              audioSettings.originalAudioEnabled && !sourceHasNoAudio
                ? 'translate-x-6'
                : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* 2. Live Volume Control (0%–200%), Mute/Unmute & Audio Preview */}
      <div
        className={`space-y-3 pt-3 border-t border-white/[0.08] transition-opacity ${
          audioDisabled ? 'opacity-45 pointer-events-none' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="cf-audio-volume-slider" className="text-xs font-semibold text-white">
            Volume
          </label>
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
            <span
              className={`font-semibold ${
                audioSettings.muted || effectiveVolumeDisplay === 0
                  ? 'text-rose-300'
                  : isBoosted
                  ? 'text-amber-300'
                  : 'text-indigo-200'
              }`}
            >
              {audioSettings.muted ? 'Muted' : `${effectiveVolumeDisplay}%`}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-400">{dbLabel}</span>
          </div>
        </div>

        {/* Touch-Friendly 0%–200% Range Slider */}
        <div className="space-y-1">
          <div className="flex items-center h-9">
            <input
              id="cf-audio-volume-slider"
              type="range"
              min={MIN_AUDIO_VOLUME}
              max={MAX_AUDIO_VOLUME}
              step={1}
              disabled={audioDisabled}
              aria-label="Audio volume percentage"
              aria-valuetext={
                audioSettings.muted ? 'Muted' : `${audioSettings.volume} percent (${dbLabel})`
              }
              value={audioSettings.muted ? 0 : audioSettings.volume}
              onChange={(e) => handleVolumeSlider(Number(e.target.value))}
              className="w-full h-2 rounded-lg bg-[#1C2030] accent-indigo-500 cursor-pointer touch-pan-y"
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 px-0.5">
            <span>0%</span>
            <span className="text-slate-400">100% Original</span>
            <span>200% (+6 dB)</span>
          </div>
        </div>

        {/* Quick Volume Level Buttons (Touch-Friendly) */}
        <div className="grid grid-cols-5 gap-1">
          {VOLUME_QUICK_PRESETS.map((preset) => {
            const active = !audioSettings.muted && audioSettings.volume === preset;
            return (
              <button
                key={preset}
                type="button"
                disabled={audioDisabled}
                onClick={() => handleVolumePreset(preset)}
                className={`min-h-[36px] sm:min-h-[30px] rounded-lg border text-[11px] font-mono tabular-nums font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-indigo-400 bg-indigo-500/20 text-white'
                    : 'border-white/[0.08] bg-[#171A25] text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                {preset}%
              </button>
            );
          })}
        </div>

        {isBoosted && (
          <p className="text-[11px] text-amber-200/85 leading-relaxed">
            Volume boosted above 100%. A gentle soft limiter stays active in preview and export to
            prevent harsh clipping.
          </p>
        )}

        {/* Mute/Unmute + Synchronized Audio Preview Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={audioDisabled}
            onClick={handleToggleMute}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
              audioSettings.muted || audioSettings.volume === 0
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                : 'border-white/10 bg-[#171A25] text-slate-200 hover:text-white hover:bg-[#1E2231]'
            }`}
          >
            {audioSettings.muted || audioSettings.volume === 0 ? (
              <>
                <VolumeX className="w-4 h-4 shrink-0" />
                Unmute
              </>
            ) : audioSettings.volume < 60 ? (
              <>
                <Volume1 className="w-4 h-4 shrink-0" />
                Mute
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 shrink-0" />
                Mute
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!video}
            onClick={onTogglePlayPreview}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              isPlaying
                ? 'bg-indigo-500/20 border border-indigo-400/50 text-indigo-100 hover:bg-indigo-500/30'
                : 'bg-indigo-500 hover:bg-indigo-400 text-white'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
                Pause Preview
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                Preview Audio
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3. Smooth Fade In & Fade Out Effects */}
      <div
        className={`space-y-3.5 pt-3 border-t border-white/[0.08] transition-opacity ${
          audioDisabled || audioSettings.muted || audioSettings.volume === 0
            ? 'opacity-45 pointer-events-none'
            : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-white">Fade Effects</h3>
          <span className="text-[10px] text-slate-500">Applied in preview &amp; export</span>
        </div>

        {/* Fade In */}
        <div className="space-y-2 p-2.5 rounded-xl bg-[#151824] border border-white/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                role="switch"
                aria-checked={audioSettings.fadeInEnabled}
                aria-label="Enable audio fade-in"
                onClick={handleToggleFadeIn}
                className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors ${
                  audioSettings.fadeInEnabled
                    ? 'bg-indigo-500 border-indigo-400'
                    : 'bg-[#0D0F16] border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    audioSettings.fadeInEnabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span className="font-medium text-slate-200 truncate">Fade In</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-[11px] text-indigo-200">
                {audioSettings.fadeInEnabled ? `${effectiveFades.fadeIn.toFixed(1)}s` : 'Off'}
              </span>
              {audioSettings.fadeInEnabled && (
                <button
                  type="button"
                  onClick={onPreviewFadeIn}
                  title="Jump to 0:00 and preview audio fade-in"
                  className="inline-flex items-center gap-1 min-h-[30px] px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  Test
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 h-8">
            <input
              type="range"
              aria-label="Fade-in duration in seconds"
              min={MIN_FADE_DURATION}
              max={maxFadeSlider}
              step={0.1}
              value={Math.min(audioSettings.fadeInDuration, maxFadeSlider)}
              onChange={(e) => handleFadeInDuration(Number(e.target.value))}
              className="flex-1 h-2 rounded-lg bg-[#0B0C10] accent-indigo-500 cursor-pointer"
            />
            <span className="w-10 text-right font-mono tabular-nums text-[10px] text-slate-400">
              {Math.min(audioSettings.fadeInDuration, maxFadeSlider).toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Fade Out */}
        <div className="space-y-2 p-2.5 rounded-xl bg-[#151824] border border-white/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                role="switch"
                aria-checked={audioSettings.fadeOutEnabled}
                aria-label="Enable audio fade-out"
                onClick={handleToggleFadeOut}
                className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors ${
                  audioSettings.fadeOutEnabled
                    ? 'bg-indigo-500 border-indigo-400'
                    : 'bg-[#0D0F16] border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    audioSettings.fadeOutEnabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span className="font-medium text-slate-200 truncate">Fade Out</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono tabular-nums text-[11px] text-indigo-200">
                {audioSettings.fadeOutEnabled ? `${effectiveFades.fadeOut.toFixed(1)}s` : 'Off'}
              </span>
              {audioSettings.fadeOutEnabled && (
                <button
                  type="button"
                  onClick={onPreviewFadeOut}
                  title="Jump near end of video and preview audio fade-out"
                  className="inline-flex items-center gap-1 min-h-[30px] px-2 py-0.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                  Test
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 h-8">
            <input
              type="range"
              aria-label="Fade-out duration in seconds"
              min={MIN_FADE_DURATION}
              max={maxFadeSlider}
              step={0.1}
              value={Math.min(audioSettings.fadeOutDuration, maxFadeSlider)}
              onChange={(e) => handleFadeOutDuration(Number(e.target.value))}
              className="flex-1 h-2 rounded-lg bg-[#0B0C10] accent-indigo-500 cursor-pointer"
            />
            <span className="w-10 text-right font-mono tabular-nums text-[10px] text-slate-400">
              {Math.min(audioSettings.fadeOutDuration, maxFadeSlider).toFixed(1)}s
            </span>
          </div>
        </div>

        {fadesWereClamped && (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Fade durations were proportionally scaled to fit this{' '}
            <span className="font-mono tabular-nums text-slate-200">
              {formatDuration(duration)}
            </span>{' '}
            video ({effectiveFades.fadeIn.toFixed(1)}s in · {effectiveFades.fadeOut.toFixed(1)}s out).
          </p>
        )}
      </div>

      {/* 4. Export Audio Summary & Direct Link */}
      <div className="pt-3 border-t border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">Export Audio Output</span>
          <button
            type="button"
            onClick={onOpenExportTab}
            className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200 transition-colors whitespace-nowrap"
          >
            Export Settings
          </button>
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed">{exportPlan.detailLabel}</p>
        <p className="text-[10px] text-slate-500 leading-relaxed">
          All audio adjustments run locally via Web Audio API and FFmpeg.wasm with exact video &amp;
          caption timing sync.
        </p>
      </div>
    </div>
  );
};
