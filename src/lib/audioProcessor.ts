import { AudioSettings } from '../types/caption';

export const MIN_AUDIO_VOLUME = 0;
export const MAX_AUDIO_VOLUME = 200;
export const MIN_FADE_DURATION = 0.1;
export const MAX_FADE_DURATION = 15;

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  volume: 100,
  muted: false,
  originalAudioEnabled: true,
  fadeInEnabled: false,
  fadeInDuration: 1.5,
  fadeOutEnabled: false,
  fadeOutDuration: 1.5,
};

/**
 * Sanitizes and clamps any partial/persisted audio settings into valid bounds.
 */
export function sanitizeAudioSettings(raw?: Partial<AudioSettings> | null): AudioSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  const volume =
    typeof raw.volume === 'number' && Number.isFinite(raw.volume)
      ? Math.round(Math.max(MIN_AUDIO_VOLUME, Math.min(MAX_AUDIO_VOLUME, raw.volume)))
      : DEFAULT_AUDIO_SETTINGS.volume;
  const fadeInDuration =
    typeof raw.fadeInDuration === 'number' && Number.isFinite(raw.fadeInDuration)
      ? Number(Math.max(MIN_FADE_DURATION, Math.min(MAX_FADE_DURATION, raw.fadeInDuration)).toFixed(2))
      : DEFAULT_AUDIO_SETTINGS.fadeInDuration;
  const fadeOutDuration =
    typeof raw.fadeOutDuration === 'number' && Number.isFinite(raw.fadeOutDuration)
      ? Number(Math.max(MIN_FADE_DURATION, Math.min(MAX_FADE_DURATION, raw.fadeOutDuration)).toFixed(2))
      : DEFAULT_AUDIO_SETTINGS.fadeOutDuration;

  return {
    volume,
    muted: Boolean(raw.muted),
    originalAudioEnabled:
      typeof raw.originalAudioEnabled === 'boolean'
        ? raw.originalAudioEnabled
        : DEFAULT_AUDIO_SETTINGS.originalAudioEnabled,
    fadeInEnabled: Boolean(raw.fadeInEnabled),
    fadeInDuration,
    fadeOutEnabled: Boolean(raw.fadeOutEnabled),
    fadeOutDuration,
  };
}

/**
 * Computes safe, non-overlapping fade-in and fade-out durations clamped to the actual video duration.
 * If fadeIn + fadeOut exceeds totalDuration, both are proportionally scaled so transitions stay smooth.
 */
export function resolveEffectiveFades(
  settings: AudioSettings,
  durationSec: number
): { fadeIn: number; fadeOut: number; fadeOutStart: number } {
  const safeDuration =
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDuration <= 0.05) {
    return { fadeIn: 0, fadeOut: 0, fadeOutStart: 0 };
  }

  let fadeIn = settings.fadeInEnabled
    ? Math.max(0, Math.min(safeDuration, settings.fadeInDuration))
    : 0;
  let fadeOut = settings.fadeOutEnabled
    ? Math.max(0, Math.min(safeDuration, settings.fadeOutDuration))
    : 0;

  const combined = fadeIn + fadeOut;
  if (combined > safeDuration && combined > 0) {
    const scale = safeDuration / combined;
    fadeIn = Number((fadeIn * scale).toFixed(3));
    fadeOut = Number((fadeOut * scale).toFixed(3));
  }

  const fadeOutStart = Math.max(0, Number((safeDuration - fadeOut).toFixed(3)));
  return {
    fadeIn: Number(fadeIn.toFixed(3)),
    fadeOut: Number(fadeOut.toFixed(3)),
    fadeOutStart,
  };
}

/**
 * True when audio settings represent unmodified 100% original audio (enables zero-reencode lossless copy).
 */
export function isOriginalAudioUnmodified(settings: AudioSettings): boolean {
  return (
    settings.originalAudioEnabled &&
    !settings.muted &&
    settings.volume === 100 &&
    !settings.fadeInEnabled &&
    !settings.fadeOutEnabled
  );
}

/**
 * True when the final output should contain an audible audio stream.
 */
export function willExportAudioTrack(
  settings: AudioSettings,
  sourceHasAudio?: boolean
): boolean {
  if (sourceHasAudio === false) return false;
  if (!settings.originalAudioEnabled) return false;
  if (settings.muted) return false;
  if (settings.volume <= 0) return false;
  return true;
}

/**
 * Computes the exact linear gain multiplier (0.0 to 2.0) at a given timestamp `timeSec`
 * across volume, mute, original-audio toggle, and smooth fade-in / fade-out ramps.
 */
export function computeEffectiveGainAtTime(
  timeSec: number,
  durationSec: number,
  settings: AudioSettings
): number {
  if (!settings.originalAudioEnabled || settings.muted || settings.volume <= 0) {
    return 0;
  }

  const baseGain = Math.max(0, Math.min(2, settings.volume / 100));
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDuration <= 0.05) {
    return baseGain;
  }

  const clampedTime = Math.max(0, Math.min(safeDuration, Number.isFinite(timeSec) ? timeSec : 0));
  const { fadeIn, fadeOut, fadeOutStart } = resolveEffectiveFades(settings, safeDuration);

  let envelope = 1;
  if (fadeIn > 0.001 && clampedTime < fadeIn) {
    envelope *= Math.max(0, Math.min(1, clampedTime / fadeIn));
  }
  if (fadeOut > 0.001 && clampedTime > fadeOutStart) {
    const remaining = Math.max(0, safeDuration - clampedTime);
    envelope *= Math.max(0, Math.min(1, remaining / fadeOut));
  }

  return Number((baseGain * envelope).toFixed(5));
}

/**
 * Formats a 0–200% linear volume value as a studio decibel readout (e.g. "0.0 dB", "+6.0 dB", "-∞ dB").
 */
export function formatVolumeDecibels(volumePercent: number, muted = false): string {
  if (muted || volumePercent <= 0) return '-∞ dB';
  const db = 20 * Math.log10(volumePercent / 100);
  if (Math.abs(db) < 0.05) return '0.0 dB';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

/**
 * Builds the exact FFmpeg `-af` audio filter chain matching the live Web Audio preview.
 * Returns `null` when audio is either stripped/silent or completely unmodified (100% lossless copy).
 */
export function buildFFmpegAudioFilterChain(
  settings: AudioSettings,
  durationSec: number
): string | null {
  if (!settings.originalAudioEnabled || settings.muted || settings.volume <= 0) {
    return null;
  }

  const filters: string[] = [];
  if (settings.volume !== 100) {
    const linear = Math.max(0, Math.min(2, settings.volume / 100));
    filters.push(`volume=${linear.toFixed(4)}`);
  }

  const { fadeIn, fadeOut, fadeOutStart } = resolveEffectiveFades(settings, durationSec);
  if (fadeIn > 0.01) {
    filters.push(`afade=t=in:st=0:d=${fadeIn.toFixed(3)}`);
  }
  if (fadeOut > 0.01) {
    filters.push(`afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOut.toFixed(3)}`);
  }

  // Engage transparent soft-limiter when boosting above 100% to prevent harsh digital clipping
  if (settings.volume > 100) {
    filters.push('alimiter=limit=0.98:attack=5:release=50');
  }

  return filters.length > 0 ? filters.join(',') : null;
}

/**
 * Produces an accurate, transparent summary of how audio will be written to the exported video.
 */
export function describeAudioExportPlan(
  settings: AudioSettings,
  sourceHasAudio?: boolean,
  durationSec = 0
): {
  mode: 'no-source-audio' | 'stripped' | 'lossless-original' | 'processed';
  shortLabel: string;
  detailLabel: string;
} {
  if (sourceHasAudio === false) {
    return {
      mode: 'no-source-audio',
      shortLabel: 'No audio track in source',
      detailLabel: 'Source video has no audio track — exporting clean video-only file.',
    };
  }
  if (!settings.originalAudioEnabled) {
    return {
      mode: 'stripped',
      shortLabel: 'Export without audio',
      detailLabel: 'Original audio disabled — exported file will contain video only.',
    };
  }
  if (settings.muted || settings.volume <= 0) {
    return {
      mode: 'stripped',
      shortLabel: 'Muted (no audio track)',
      detailLabel: 'Audio is muted (0%) — exported file will omit audio.',
    };
  }
  if (isOriginalAudioUnmodified(settings)) {
    return {
      mode: 'lossless-original',
      shortLabel: 'Original audio preserved',
      detailLabel: 'Original audio preserved at 100% volume with no fade effects.',
    };
  }

  const parts: string[] = [];
  if (settings.volume !== 100) {
    parts.push(`Vol ${settings.volume}%`);
  }
  const { fadeIn, fadeOut } = resolveEffectiveFades(settings, durationSec > 0 ? durationSec : 60);
  if (settings.fadeInEnabled && fadeIn > 0) {
    parts.push(`Fade in ${fadeIn.toFixed(1)}s`);
  }
  if (settings.fadeOutEnabled && fadeOut > 0) {
    parts.push(`Fade out ${fadeOut.toFixed(1)}s`);
  }
  const summary = parts.join(' · ') || 'Adjusted audio';
  return {
    mode: 'processed',
    shortLabel: summary,
    detailLabel: `Applying ${summary} directly on your device during export.`,
  };
}

/**
 * Live Web Audio API graph controller attached directly to the preview `<video>` element.
 *
 * Performance & compatibility design:
 * - Zero extra audio decoding (streams directly from the browser's native `<video>` decoder).
 * - Supports 0%–200% gain boost + smooth fade-in / fade-out curves on Desktop, Android, and iOS.
 * - Uses a gentle DynamicsCompressorNode soft-limiter only when volume > 100% to avoid clipping.
 * - Provides a lightweight AnalyserNode peak readout without allocating buffers per frame.
 * - Releases AudioContext and disconnects all nodes cleanly via `dispose()`.
 */
export class LiveVideoAudioEngine {
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private meterBuffer: Float32Array<ArrayBuffer> | null = null;
  private attachedVideo: HTMLVideoElement | null = null;
  private webAudioFailed = false;

  /**
   * Lazily initializes or resumes the Web Audio graph for `videoEl`.
   * Must be invoked on or after a user gesture for iOS Safari / Android Chrome autoplay policies.
   */
  public ensureConnected(videoEl: HTMLVideoElement | null): boolean {
    if (!videoEl || this.webAudioFailed) return false;
    if (typeof window === 'undefined') return false;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) {
      this.webAudioFailed = true;
      return false;
    }

    // If video element instance changed, dispose previous AudioContext first
    if (this.attachedVideo && this.attachedVideo !== videoEl) {
      this.dispose();
    }

    if (!this.audioCtx) {
      try {
        const ctx = new AudioCtxCtor();
        const source = ctx.createMediaElementSource(videoEl);
        const gain = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -1.5;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.004;
        limiter.release.value = 0.06;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;

        source.connect(gain);
        gain.connect(limiter);
        limiter.connect(analyser);
        analyser.connect(ctx.destination);

        // Keep native element volume at 1.0 and unmuted while Web Audio GainNode owns full 0–200% range
        videoEl.volume = 1;
        videoEl.muted = false;

        this.audioCtx = ctx;
        this.sourceNode = source;
        this.gainNode = gain;
        this.limiterNode = limiter;
        this.analyserNode = analyser;
        this.meterBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
        this.attachedVideo = videoEl;
      } catch {
        this.webAudioFailed = true;
        return false;
      }
    }

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }

    return Boolean(this.audioCtx && this.gainNode);
  }

  /**
   * Resumes a suspended AudioContext (crucial on iOS Safari & Android Chrome inside click/touch handlers).
   */
  public resumeIfNeeded(): void {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
  }

  /**
   * Synchronizes real-time output gain with `currentTime`, `duration`, and `AudioSettings`.
   * Falls back cleanly to native `videoEl.volume` / `videoEl.muted` if Web Audio isn't active yet.
   */
  public syncGain(
    videoEl: HTMLVideoElement | null,
    currentTime: number,
    duration: number,
    settings: AudioSettings,
    immediate = false
  ): number {
    const targetGain = computeEffectiveGainAtTime(currentTime, duration, settings);

    if (this.audioCtx && this.gainNode && this.attachedVideo === videoEl) {
      // Ensure native video element isn't muting the Web Audio source stream
      if (videoEl) {
        if (videoEl.muted) videoEl.muted = false;
        if (videoEl.volume !== 1) {
          try {
            videoEl.volume = 1;
          } catch {
            // Read-only on iOS Safari; Web Audio GainNode handles full range
          }
        }
      }

      const now = this.audioCtx.currentTime;
      try {
        if (immediate) {
          this.gainNode.gain.cancelScheduledValues(now);
          this.gainNode.gain.setValueAtTime(targetGain, now);
        } else {
          // 15ms exponential time constant eliminates zipper noise / clicks during live scrubbing & fades
          this.gainNode.gain.setTargetAtTime(targetGain, now, 0.015);
        }
      } catch {
        this.gainNode.gain.value = targetGain;
      }
      return targetGain;
    }

    // Fallback when Web Audio has not been attached yet
    if (videoEl) {
      const shouldMute = targetGain <= 0.0005;
      videoEl.muted = shouldMute;
      if (!shouldMute) {
        try {
          videoEl.volume = Math.max(0, Math.min(1, targetGain));
        } catch {
          // iOS Safari volume property is read-only until Web Audio attaches
        }
      }
    }
    return targetGain;
  }

  /**
   * Returns current normalized audio output level (0.0 to 1.0) from the AnalyserNode for live VU display.
   * Returns 0 cleanly when paused, muted, or not connected.
   */
  public getLiveOutputLevel(): number {
    if (!this.analyserNode || !this.meterBuffer || !this.audioCtx || this.audioCtx.state !== 'running') {
      return 0;
    }
    try {
      this.analyserNode.getFloatTimeDomainData(this.meterBuffer);
      let sumSquares = 0;
      const len = this.meterBuffer.length;
      for (let i = 0; i < len; i++) {
        const sample = this.meterBuffer[i];
        sumSquares += sample * sample;
      }
      const rms = Math.sqrt(sumSquares / len);
      // Scale RMS gently for intuitive visual metering
      return Math.max(0, Math.min(1, rms * 2.4));
    } catch {
      return 0;
    }
  }

  public isConnectedTo(videoEl: HTMLVideoElement | null): boolean {
    return Boolean(this.audioCtx && this.attachedVideo && this.attachedVideo === videoEl);
  }

  /**
   * Disconnects all Web Audio nodes and closes the AudioContext to release device hardware audio resources.
   */
  public dispose(): void {
    try {
      this.sourceNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.gainNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.limiterNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.analyserNode?.disconnect();
    } catch {
      // ignore
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this.sourceNode = null;
    this.gainNode = null;
    this.limiterNode = null;
    this.analyserNode = null;
    this.meterBuffer = null;
    this.attachedVideo = null;
    this.webAudioFailed = false;
  }
}
