import {
  AudioSettings,
  ExportConfig,
  ExportFps,
  ExportQuality,
  ExportResolution,
  VideoMetadata,
} from '../types/caption';
import { computeTargetDimensions } from '../data/aspectRatios';
import { formatBytes } from './audioExtractor';
import { DEFAULT_AUDIO_SETTINGS, willExportAudioTrack } from './audioProcessor';

export interface BrowserExportEnvironment {
  isMobile: boolean;
  isIOS: boolean;
  deviceMemoryGB: number | null;
  hardwareConcurrency: number;
  hasMediaRecorder: boolean;
  hasNativeMp4Recorder: boolean;
  hasWebmRecorder: boolean;
  hasWebCodecs: boolean;
  hasWasm: boolean;
  hasWebWorker: boolean;
  maxRecommendedShortSide: number;
}

export interface ResolutionCapabilityOption {
  id: ExportResolution;
  label: string;
  badge: string;
  width: number;
  height: number;
  supported: boolean;
  recommended?: boolean;
  reason?: string;
}

export interface FpsCapabilityOption {
  id: ExportFps;
  label: string;
  resolvedFps: number;
  supported: boolean;
  reason?: string;
}

export interface FormatCapabilityOption {
  id: 'mp4' | 'webm';
  label: string;
  codecSummary: string;
  supported: boolean;
  reason?: string;
}

export interface QualityPresetSpec {
  id: ExportQuality;
  label: string;
  description: string;
  crf: number;
  ffmpegPreset: 'fast' | 'veryfast' | 'ultrafast';
  bitrateMultiplier: number;
  audioBitrateBps: number;
}

export interface FileSizeEstimate {
  estimatedBytes: number;
  minBytes: number;
  maxBytes: number;
  videoBitrateBps: number;
  audioBitrateBps: number;
  formattedEstimate: string;
  formattedRange: string;
  bitrateLabel: string;
}

export const QUALITY_PRESETS: QualityPresetSpec[] = [
  {
    id: 'high',
    label: 'High',
    description: 'Sharpest text edges & minimal compression (CRF 18)',
    crf: 18,
    ffmpegPreset: 'fast',
    bitrateMultiplier: 1.45,
    audioBitrateBps: 192_000,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'Recommended quality & fast browser export (CRF 22)',
    crf: 22,
    ffmpegPreset: 'veryfast',
    bitrateMultiplier: 1.0,
    audioBitrateBps: 160_000,
  },
  {
    id: 'compact',
    label: 'Compact',
    description: 'Smaller file size for quick social sharing (CRF 27)',
    crf: 27,
    ffmpegPreset: 'ultrafast',
    bitrateMultiplier: 0.62,
    audioBitrateBps: 128_000,
  },
];

export function getQualityPresetSpec(quality?: ExportQuality): QualityPresetSpec {
  return QUALITY_PRESETS.find((q) => q.id === quality) ?? QUALITY_PRESETS[1];
}

export function detectBrowserExportEnvironment(): BrowserExportEnvironment {
  const isBrowser = typeof window !== 'undefined' && typeof navigator !== 'undefined';
  const ua = isBrowser ? navigator.userAgent || '' : '';
  const isIOS = /iPad|iPhone|iPod/i.test(ua) || (isBrowser && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMobile = isIOS || /Android|webOS|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);

  const nav = isBrowser ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const deviceMemoryGB = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null;
  const hardwareConcurrency = isBrowser && typeof navigator.hardwareConcurrency === 'number'
    ? navigator.hardwareConcurrency
    : 4;

  const hasMediaRecorder = isBrowser && typeof MediaRecorder !== 'undefined';
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  const hasNativeMp4Recorder =
    hasMediaRecorder && mp4Candidates.some((m) => MediaRecorder.isTypeSupported(m));
  const hasWebmRecorder =
    hasMediaRecorder && webmCandidates.some((m) => MediaRecorder.isTypeSupported(m));
  const hasWebCodecs = isBrowser && typeof (window as unknown as { VideoEncoder?: unknown }).VideoEncoder !== 'undefined';
  const hasWasm = typeof WebAssembly === 'object';
  const hasWebWorker = typeof Worker !== 'undefined';

  let maxRecommendedShortSide = 2160;
  if (isIOS) {
    maxRecommendedShortSide = 1080;
  } else if (isMobile) {
    maxRecommendedShortSide = deviceMemoryGB !== null && deviceMemoryGB >= 6 ? 1440 : 1080;
  } else if (deviceMemoryGB !== null && deviceMemoryGB <= 2) {
    maxRecommendedShortSide = 720;
  } else if (deviceMemoryGB !== null && deviceMemoryGB <= 4) {
    maxRecommendedShortSide = 1080;
  }

  return {
    isMobile,
    isIOS,
    deviceMemoryGB,
    hardwareConcurrency,
    hasMediaRecorder,
    hasNativeMp4Recorder,
    hasWebmRecorder,
    hasWebCodecs,
    hasWasm,
    hasWebWorker,
    maxRecommendedShortSide,
  };
}

export function resolveExportFps(fps: ExportFps | undefined, detectedFps?: number): number {
  if (typeof fps === 'number' && Number.isFinite(fps) && fps >= 12 && fps <= 120) {
    return fps;
  }
  if (typeof detectedFps === 'number' && Number.isFinite(detectedFps) && detectedFps >= 15 && detectedFps <= 60) {
    return Math.round(detectedFps);
  }
  return 30;
}

/**
 * Evaluates all 6 export resolution tiers (480p, 720p, 1080p, 1440p 2K, 2160p 4K, Original)
 * against both the loaded source video dimensions and available browser/device memory.
 */
export function getResolutionOptions(
  video: VideoMetadata | null,
  config: ExportConfig,
  env: BrowserExportEnvironment = detectBrowserExportEnvironment()
): ResolutionCapabilityOption[] {
  const srcW = video?.width || 1920;
  const srcH = video?.height || 1080;
  const srcShort = Math.min(srcW, srcH);

  const tiers: Array<{ id: ExportResolution; label: string; badge: string; shortSide: number }> = [
    { id: '480p', label: '480p SD', badge: '480p', shortSide: 480 },
    { id: '720p', label: '720p HD', badge: '720p', shortSide: 720 },
    { id: '1080p', label: '1080p Full HD', badge: '1080p', shortSide: 1080 },
    { id: '1440p', label: '1440p 2K', badge: '2K', shortSide: 1440 },
    { id: '2160p', label: '2160p 4K', badge: '4K', shortSide: 2160 },
    { id: 'original', label: 'Original', badge: `${srcShort}p`, shortSide: srcShort },
  ];

  return tiers.map((tier) => {
    const dims = computeTargetDimensions(
      srcW,
      srcH,
      tier.id,
      config.aspectRatio,
      config.customWidth,
      config.customHeight
    );
    const outShort = Math.min(dims.width, dims.height);

    let supported = true;
    let reason: string | undefined;

    if (video && tier.id !== 'original') {
      // Avoid artificial upscaling beyond native source video resolution (allow tiny rounding tolerance)
      if (tier.shortSide > srcShort + 32) {
        supported = false;
        reason = `Source video is ${srcW}×${srcH} (${srcShort}p). Exporting at ${tier.label} would upscale beyond original quality.`;
      }
    }

    if (supported && outShort > env.maxRecommendedShortSide) {
      supported = false;
      if (env.isMobile) {
        reason = `${tier.label} (${dims.width}×${dims.height}) exceeds mobile browser video encoding memory. Select ${env.maxRecommendedShortSide}p or lower.`;
      } else if (env.deviceMemoryGB !== null) {
        reason = `This device reports ~${env.deviceMemoryGB} GB RAM. ${tier.label} browser rendering is disabled to prevent out-of-memory crashes—choose ${env.maxRecommendedShortSide}p or lower.`;
      } else {
        reason = `${tier.label} exceeds safe browser canvas encoder limits on this device.`;
      }
    }

    const recommended =
      supported &&
      ((srcShort >= 1080 && tier.id === '1080p') ||
        (srcShort < 1080 && srcShort >= 720 && tier.id === '720p') ||
        (srcShort < 720 && tier.id === 'original'));

    return {
      id: tier.id,
      label: tier.label,
      badge: tier.badge,
      width: dims.width,
      height: dims.height,
      supported,
      recommended,
      reason,
    };
  });
}

/**
 * Evaluates supported frame rates (24, 25, 30, 50, 60, Original) taking output resolution and
 * device CPU/RAM into account so high-FPS 4K doesn't stall low-power devices.
 */
export function getFpsOptions(
  video: VideoMetadata | null,
  config: ExportConfig,
  env: BrowserExportEnvironment = detectBrowserExportEnvironment()
): FpsCapabilityOption[] {
  const srcFps = video?.detectedFps ? Math.round(video.detectedFps) : 30;
  const dims = computeTargetDimensions(
    video?.width || 1920,
    video?.height || 1080,
    config.resolution,
    config.aspectRatio,
    config.customWidth,
    config.customHeight
  );
  const pixelCount = dims.width * dims.height;
  const is4k = pixelCount >= 3840 * 2100;
  const is2k = pixelCount >= 2560 * 1400;

  const list: Array<{ id: ExportFps; label: string; resolvedFps: number }> = [
    { id: 'original', label: `Original (${srcFps} FPS)`, resolvedFps: srcFps },
    { id: 24, label: '24 FPS (Cinema)', resolvedFps: 24 },
    { id: 25, label: '25 FPS (PAL)', resolvedFps: 25 },
    { id: 30, label: '30 FPS (Standard)', resolvedFps: 30 },
    { id: 50, label: '50 FPS (Smooth PAL)', resolvedFps: 50 },
    { id: 60, label: '60 FPS (Ultra Smooth)', resolvedFps: 60 },
  ];

  return list.map((opt) => {
    let supported = true;
    let reason: string | undefined;

    if ((opt.id === 50 || opt.id === 60) && is4k && (env.isMobile || env.hardwareConcurrency <= 4)) {
      supported = false;
      reason = `${opt.id} FPS at 4K exceeds this device's real-time browser encoding capacity. Use 30 FPS or switch to 1080p ${opt.id} FPS.`;
    } else if (opt.id === 60 && is2k && env.isMobile) {
      supported = false;
      reason = '60 FPS at 2K is disabled on mobile devices to prevent frame drops. Use 30 FPS or 1080p.';
    }

    return {
      ...opt,
      supported,
      reason,
    };
  });
}

export function getFormatOptions(
  env: BrowserExportEnvironment = detectBrowserExportEnvironment()
): FormatCapabilityOption[] {
  const canExportMp4 = env.hasNativeMp4Recorder || (env.hasWebmRecorder && env.hasWasm);
  const mp4Summary = env.hasWasm
    ? 'H.264 + AAC (FFmpeg.wasm / Universal)'
    : 'H.264 + AAC (Native Browser)';

  return [
    {
      id: 'mp4',
      label: 'MP4 (H.264)',
      codecSummary: mp4Summary,
      supported: canExportMp4,
      reason: canExportMp4
        ? undefined
        : 'This browser lacks both native MP4 MediaRecorder and WebAssembly support for local MP4 encoding.',
    },
    {
      id: 'webm',
      label: 'WebM (VP9 / VP8)',
      codecSummary: 'VP9/VP8 + Opus (Fastest local export)',
      supported: env.hasWebmRecorder,
      reason: env.hasWebmRecorder
        ? undefined
        : 'This browser (such as iOS Safari) does not support WebM video recording. Select MP4 instead.',
    },
  ];
}

/**
 * Computes realistic video & audio target bitrates + estimated final file size for live UI display.
 */
export function computeTargetBitrates(
  width: number,
  height: number,
  fps: number,
  quality: ExportQuality,
  format: 'mp4' | 'webm',
  hasAudio = true
): { videoBitrateBps: number; audioBitrateBps: number } {
  const spec = getQualityPresetSpec(quality);
  const pixels = Math.max(1, width * height);

  // Reference baseline: 1920x1080 @ 30fps Balanced H.264 ≈ 7.5 Mbps
  const pixelFactor = pixels / (1920 * 1080);
  // Frame rate scales bitrate sub-linearly (~0.65 exponent matches H.264/VP9 inter-frame compression)
  const fpsFactor = Math.pow(Math.max(15, fps) / 30, 0.65);
  const codecFactor = format === 'webm' ? 0.85 : 1.0;

  const rawVideoBps = 7_500_000 * pixelFactor * fpsFactor * spec.bitrateMultiplier * codecFactor;
  const videoBitrateBps = Math.round(Math.max(900_000, Math.min(35_000_000, rawVideoBps)));
  const audioBitrateBps = hasAudio ? spec.audioBitrateBps : 0;

  return { videoBitrateBps, audioBitrateBps };
}

export function estimateExportFileSize(
  video: VideoMetadata | null,
  config: ExportConfig,
  audioSettings: AudioSettings = DEFAULT_AUDIO_SETTINGS
): FileSizeEstimate | null {
  if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
    return null;
  }

  const dims = computeTargetDimensions(
    video.width,
    video.height,
    config.resolution,
    config.aspectRatio,
    config.customWidth,
    config.customHeight
  );
  const resolvedFps = resolveExportFps(config.fps, video.detectedFps);
  const includeAudio = willExportAudioTrack(audioSettings, video.hasAudio);
  const { videoBitrateBps, audioBitrateBps } = computeTargetBitrates(
    dims.width,
    dims.height,
    resolvedFps,
    config.quality,
    config.format,
    includeAudio
  );

  // Add ~3% container overhead (MP4 moov/mdat or WebM EBML clusters)
  const estimatedBytes = Math.round(((videoBitrateBps + audioBitrateBps) / 8) * video.duration * 1.03);
  const minBytes = Math.round(estimatedBytes * 0.72);
  const maxBytes = Math.round(estimatedBytes * 1.28);
  const mbps = ((videoBitrateBps + audioBitrateBps) / 1_000_000).toFixed(1);

  return {
    estimatedBytes,
    minBytes,
    maxBytes,
    videoBitrateBps,
    audioBitrateBps,
    formattedEstimate: `~${formatBytes(estimatedBytes)}`,
    formattedRange: `${formatBytes(minBytes)} – ${formatBytes(maxBytes)}`,
    bitrateLabel: `${mbps} Mbps`,
  };
}

/**
 * Ensures the active ExportConfig always uses a supported resolution, FPS, and format
 * for the loaded source video and user device, returning an explanation if adjusted.
 */
export function sanitizeExportConfigForDevice(
  video: VideoMetadata,
  config: ExportConfig,
  env: BrowserExportEnvironment = detectBrowserExportEnvironment()
): { config: ExportConfig; adjustmentNotice: string | null } {
  const next: ExportConfig = { ...config };
  const notes: string[] = [];

  const resOptions = getResolutionOptions(video, next, env);
  const currentRes = resOptions.find((r) => r.id === next.resolution);
  if (!currentRes || !currentRes.supported) {
    const fallback =
      resOptions.find((r) => r.supported && r.recommended) ??
      resOptions.find((r) => r.supported && r.id === '1080p') ??
      resOptions.find((r) => r.supported && r.id === '720p') ??
      resOptions.find((r) => r.supported && r.id === 'original') ??
      resOptions.find((r) => r.supported);
    if (fallback) {
      notes.push(`Resolution adjusted to ${fallback.label} (${currentRes?.reason || 'device limit'}).`);
      next.resolution = fallback.id;
    }
  }

  const fpsOptions = getFpsOptions(video, next, env);
  const currentFps = fpsOptions.find((f) => f.id === next.fps);
  if (!currentFps || !currentFps.supported) {
    next.fps = 30;
    notes.push('Frame rate adjusted to 30 FPS for smooth local encoding.');
  }

  const fmtOptions = getFormatOptions(env);
  const currentFmt = fmtOptions.find((f) => f.id === next.format);
  if (!currentFmt || !currentFmt.supported) {
    const fallbackFmt = fmtOptions.find((f) => f.supported);
    if (fallbackFmt) {
      next.format = fallbackFmt.id;
      notes.push(`Format switched to ${fallbackFmt.label} (${currentFmt?.reason || 'browser compatibility'}).`);
    }
  }

  return {
    config: next,
    adjustmentNotice: notes.length > 0 ? notes.join(' ') : null,
  };
}
