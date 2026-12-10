import {
  AudioSettings,
  CaptionSegment,
  CaptionStyle,
  ExportConfig,
  ExportProgress,
  SubtitleTrack,
  VideoMetadata,
} from '../types/caption';
import { computeTargetDimensions } from '../data/aspectRatios';
import {
  drawVideoFrameWithFraming,
  renderMultiTrackCaptionsToCanvas,
} from './captionRenderer';
import {
  computeTargetBitrates,
  detectBrowserExportEnvironment,
  getQualityPresetSpec,
  resolveExportFps,
} from './exportCapabilities';
import {
  buildFFmpegAudioFilterChain,
  computeEffectiveGainAtTime,
  DEFAULT_AUDIO_SETTINGS,
  describeAudioExportPlan,
  isOriginalAudioUnmodified,
  sanitizeAudioSettings,
  willExportAudioTrack,
} from './audioProcessor';
import { ensureFontLoaded } from './fontManager';

export class ExportEngineError extends Error {
  suggestedAlternative?: ExportProgress['suggestedAlternative'];

  constructor(
    message: string,
    suggestedAlternative?: ExportProgress['suggestedAlternative']
  ) {
    super(message);
    this.name = 'ExportEngineError';
    this.suggestedAlternative = suggestedAlternative;
  }
}

interface RecorderFormatChoice {
  mimeType: string;
  isNativeMp4: boolean;
}

function getBestRecorderMimeType(
  preferredFormat: 'mp4' | 'webm',
  preferNativeMp4: boolean
): RecorderFormatChoice {
  if (typeof MediaRecorder === 'undefined') {
    throw new ExportEngineError(
      'MediaRecorder API is not supported in this browser. Try Chrome, Edge, Firefox, or Safari 14.5+.'
    );
  }

  const mp4Candidates = [
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  // Prefer native MP4 directly on mobile or whenever supported and requested
  if (preferredFormat === 'mp4' && preferNativeMp4) {
    for (const mime of mp4Candidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, isNativeMp4: true };
      }
    }
  }

  if (preferredFormat === 'webm') {
    for (const mime of webmCandidates) {
      if (MediaRecorder.isTypeSupported(mime)) {
        return { mimeType: mime, isNativeMp4: false };
      }
    }
    throw new ExportEngineError(
      'This browser does not support WebM video recording.',
      { label: 'Switch to MP4 (H.264)', patch: { format: 'mp4' } }
    );
  }

  // For desktop MP4 with FFmpeg packaging, VP9/VP8 WebM or native MP4 intermediate both work cleanly
  for (const mime of mp4Candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, isNativeMp4: true };
    }
  }
  for (const mime of webmCandidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, isNativeMp4: false };
    }
  }

  return { mimeType: '', isNativeMp4: false };
}

function buildDownshiftSuggestion(
  config: ExportConfig,
  width: number,
  height: number,
  targetFps: number
): ExportProgress['suggestedAlternative'] {
  const shortSide = Math.min(width, height);
  if (shortSide > 1080) {
    return {
      label: 'Switch to 1080p Full HD @ 30 FPS',
      patch: { resolution: '1080p', fps: 30, quality: 'balanced' },
    };
  }
  if (targetFps > 30) {
    return {
      label: 'Switch to 30 FPS Balanced',
      patch: { fps: 30, quality: 'balanced' },
    };
  }
  if (shortSide > 720) {
    return {
      label: 'Switch to 720p HD (Lower RAM)',
      patch: { resolution: '720p', quality: 'balanced' },
    };
  }
  if (config.format === 'mp4') {
    return {
      label: 'Switch to WebM (Fastest Direct Export)',
      patch: { format: 'webm', quality: 'balanced' },
    };
  }
  return {
    label: 'Switch to 480p Compact',
    patch: { resolution: '480p', fps: 30, quality: 'compact' },
  };
}

function getSafeFileExtension(filename: string): string {
  const match = filename.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return match ? match[1] : 'mp4';
}

function detectVideoElementHasAudio(video: HTMLVideoElement, metaHasAudio?: boolean): boolean {
  if (metaHasAudio === false) return false;
  const vExt = video as HTMLVideoElement & {
    mozHasAudio?: boolean;
    webkitAudioDecodedByteCount?: number;
    audioTracks?: { length: number };
  };
  if (typeof vExt.mozHasAudio === 'boolean') return vExt.mozHasAudio;
  if (vExt.audioTracks && typeof vExt.audioTracks.length === 'number') {
    return vExt.audioTracks.length > 0;
  }
  // When browsers hide audioTracks until playback, assume audio may exist unless explicitly false
  return true;
}

/**
 * Packages the rendered captioned video stream into a broadcast-compatible, faststart H.264/AAC MP4
 * inside an isolated FFmpeg WebAssembly Web Worker.
 *
 * Key engineering optimizations:
 * - Dynamically imports @ffmpeg/ffmpeg only when exporting (zero initial bundle overhead).
 * - Mounts BOTH the rendered video Blob AND the user's original video File via zero-copy WORKERFS
 *   so large source videos are never duplicated in JS/WASM heap RAM.
 * - Preserves original audio directly from the source video via `-map 1:a:0?` (stream-copying AAC
 *   with zero quality degradation when compatible, or clean high-bitrate AAC fallback; cleanly
 *   omits audio without error on silent videos).
 * - Enforces exact constant frame rate (`-r <targetFps> -vsync cfr`) and quality CRF (`18 / 22 / 27`).
 * - Cleans up virtual files, unmounts WORKERFS, and terminates the worker immediately in `finally`.
 */
async function packageMp4WithFFmpeg(params: {
  recordedBlob: Blob;
  recordedIsMp4: boolean;
  sourceFile: File;
  durationSec: number;
  targetFps: number;
  config: ExportConfig;
  audioSettings: AudioSettings;
  exportWithAudio: boolean;
  signal: AbortSignal;
  onProgress: (percent: number, message: string) => void;
}): Promise<{ blob: Blob; audioPreserved: boolean }> {
  const {
    recordedBlob,
    recordedIsMp4,
    sourceFile,
    durationSec,
    targetFps,
    config,
    audioSettings,
    exportWithAudio,
    signal,
    onProgress,
  } = params;

  onProgress(4, 'Loading FFmpeg WebAssembly worker locally...');
  const [{ FFmpeg }, { fetchFile }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/util'),
  ]);

  if (signal.aborted) {
    throw new Error('EXPORT_CANCELLED');
  }

  const qualitySpec = getQualityPresetSpec(config.quality);
  const ffmpeg = new FFmpeg();
  let lastProgressPct = 5;

  ffmpeg.on('progress', ({ progress }) => {
    const pct = Math.min(99, Math.max(lastProgressPct, Math.round(progress * 100)));
    lastProgressPct = pct;
    onProgress(
      pct,
      `Encoding ${targetFps} FPS H.264 MP4 (${qualitySpec.label}, ${pct}%)...`
    );
  });

  const { getFFmpegCoreUrls } = await import('./ffmpegCore');
  const { coreURL, wasmURL } = await getFFmpegCoreUrls();
  await ffmpeg.load({ coreURL, wasmURL });

  if (signal.aborted) {
    ffmpeg.terminate();
    throw new Error('EXPORT_CANCELLED');
  }

  const mountDir = '/cf_export_in';
  const renderedInputName = recordedIsMp4 ? 'rendered.mp4' : 'rendered.webm';
  const sourceExt = getSafeFileExtension(sourceFile.name);
  const sourceInputName = `source.${sourceExt}`;
  const outputName = 'captioned_out.mp4';

  const abortHandler = () => {
    try {
      ffmpeg.terminate();
    } catch {
      // ignore
    }
  };
  signal.addEventListener('abort', abortHandler, { once: true });

  let mountedWorkerFs = false;
  let renderedPath = renderedInputName;
  let sourcePath: string | null = null;

  try {
    // Prefer zero-copy WORKERFS mount for both rendered stream and original source file
    try {
      const renderedFile = new File([recordedBlob], renderedInputName, {
        type: recordedBlob.type || (recordedIsMp4 ? 'video/mp4' : 'video/webm'),
      });
      const sourceAliasFile =
        sourceFile.name === sourceInputName
          ? sourceFile
          : new File([sourceFile], sourceInputName, {
              type: sourceFile.type || 'video/mp4',
              lastModified: sourceFile.lastModified,
            });
      await ffmpeg.createDir(mountDir);
      await ffmpeg.mount(
        'WORKERFS' as Parameters<typeof ffmpeg.mount>[0],
        { files: [renderedFile, sourceAliasFile] },
        mountDir
      );
      renderedPath = `${mountDir}/${renderedInputName}`;
      sourcePath = `${mountDir}/${sourceInputName}`;
      mountedWorkerFs = true;
    } catch {
      await ffmpeg.writeFile(renderedInputName, await fetchFile(recordedBlob));
      renderedPath = renderedInputName;
      sourcePath = null;
    }

    const audioKbps = `${Math.round(qualitySpec.audioBitrateBps / 1000)}k`;
    const isMp4CompatibleSource =
      sourceExt === 'mp4' || sourceExt === 'm4v' || sourceExt === 'mov';

    const buildVideoArgs = (): string[] => [
      '-c:v',
      'libx264',
      '-preset',
      qualitySpec.ffmpegPreset,
      '-crf',
      String(qualitySpec.crf),
      '-r',
      String(targetFps),
      '-vsync',
      'cfr',
      '-pix_fmt',
      'yuv420p',
    ];

    let exitCode = -1;
    let audioPreserved = exportWithAudio;

    const losslessOriginalAudio = exportWithAudio && isOriginalAudioUnmodified(audioSettings);
    const ffmpegAudioFilter = exportWithAudio
      ? buildFFmpegAudioFilterChain(audioSettings, durationSec)
      : null;

    if (!exportWithAudio) {
      // Explicit export without audio (original audio disabled, muted, volume 0%, or silent source)
      onProgress(10, `Encoding ${targetFps} FPS H.264 MP4 (video-only, no audio)...`);
      audioPreserved = false;
      exitCode = await ffmpeg.exec([
        '-i',
        renderedPath,
        '-map',
        '0:v:0',
        '-an',
        ...buildVideoArgs(),
        '-movflags',
        '+faststart',
        outputName,
      ]);
    } else if (losslessOriginalAudio) {
      // Pass 1 (Preferred): Lossless stream-copy of unmodified original audio directly from source file
      if (sourcePath && isMp4CompatibleSource) {
        onProgress(10, 'Encoding H.264 video & preserving original audio stream...');
        exitCode = await ffmpeg.exec([
          '-i',
          renderedPath,
          '-i',
          sourcePath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0?',
          ...buildVideoArgs(),
          '-c:a',
          'copy',
          '-shortest',
          '-movflags',
          '+faststart',
          outputName,
        ]);
      }

      // Pass 2: Source audio exists in non-AAC codec (WebM Opus, PCM, etc.) — clean AAC from source
      if (exitCode !== 0 && sourcePath) {
        await ffmpeg.deleteFile(outputName).catch(() => {});
        lastProgressPct = 10;
        onProgress(10, `Encoding H.264 video & ${audioKbps} AAC audio from original track...`);
        exitCode = await ffmpeg.exec([
          '-i',
          renderedPath,
          '-i',
          sourcePath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0?',
          ...buildVideoArgs(),
          '-c:a',
          'aac',
          '-b:a',
          audioKbps,
          '-shortest',
          '-movflags',
          '+faststart',
          outputName,
        ]);
      }
    } else {
      // Pass 1 (Processed Audio): Apply exact volume (0–200%) & smooth fade-in / fade-out directly on original source audio
      if (sourcePath && ffmpegAudioFilter) {
        onProgress(10, 'Encoding H.264 video & applying audio volume / fade filters...');
        exitCode = await ffmpeg.exec([
          '-i',
          renderedPath,
          '-i',
          sourcePath,
          '-map',
          '0:v:0',
          '-map',
          '1:a:0?',
          ...buildVideoArgs(),
          '-af',
          ffmpegAudioFilter,
          '-c:a',
          'aac',
          '-b:a',
          audioKbps,
          '-ar',
          '48000',
          '-shortest',
          '-movflags',
          '+faststart',
          outputName,
        ]);
      }

      // Pass 2: Fallback to rendered stream (which already has Web Audio volume & fade curves baked in — no double filtering!)
      if (exitCode !== 0) {
        await ffmpeg.deleteFile(outputName).catch(() => {});
        lastProgressPct = 10;
        onProgress(10, `Encoding ${targetFps} FPS H.264 MP4 with adjusted audio...`);
        exitCode = await ffmpeg.exec([
          '-i',
          renderedPath,
          '-map',
          '0:v:0',
          '-map',
          '0:a:0?',
          ...buildVideoArgs(),
          '-c:a',
          'aac',
          '-b:a',
          audioKbps,
          '-movflags',
          '+faststart',
          outputName,
        ]);
      }
    }

    // Pass 3: Fallback using only rendered stream when lossless source mapping failed
    if (exitCode !== 0 && exportWithAudio) {
      await ffmpeg.deleteFile(outputName).catch(() => {});
      lastProgressPct = 10;
      onProgress(10, `Encoding ${targetFps} FPS H.264 MP4...`);
      exitCode = await ffmpeg.exec([
        '-i',
        renderedPath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        ...buildVideoArgs(),
        '-c:a',
        'aac',
        '-b:a',
        audioKbps,
        '-movflags',
        '+faststart',
        outputName,
      ]);
    }

    // Pass 4: Pure video-only fallback for silent videos if audio mapping failed
    if (exitCode !== 0) {
      await ffmpeg.deleteFile(outputName).catch(() => {});
      audioPreserved = false;
      exitCode = await ffmpeg.exec([
        '-i',
        renderedPath,
        '-an',
        ...buildVideoArgs(),
        '-movflags',
        '+faststart',
        outputName,
      ]);
    }

    if (exitCode !== 0) {
      throw new Error('FFmpeg WebAssembly exited with a non-zero status while encoding MP4.');
    }

    const data = await ffmpeg.readFile(outputName);
    await ffmpeg.deleteFile(outputName).catch(() => {});

    const bytes =
      data instanceof Uint8Array
        ? new Uint8Array(data)
        : new TextEncoder().encode(String(data));

    if (bytes.byteLength < 128) {
      throw new Error('FFmpeg produced an empty MP4 output buffer.');
    }

    return {
      blob: new Blob([bytes.buffer], { type: 'video/mp4' }),
      audioPreserved,
    };
  } finally {
    signal.removeEventListener('abort', abortHandler);
    try {
      await ffmpeg.deleteFile(outputName).catch(() => {});
      if (mountedWorkerFs) {
        await ffmpeg.unmount(mountDir).catch(() => {});
      } else {
        await ffmpeg.deleteFile(renderedInputName).catch(() => {});
      }
      ffmpeg.terminate();
    } catch {
      // ignore cleanup errors
    }
  }
}

/**
 * Renders the user's video locally on-device with exact Resolution (480p–4K/Original),
 * Aspect Ratio (all 12 ratios + Custom W×H), Frame Rate (24–60 FPS/Original), Quality tier,
 * 1:1 WYSIWYG multi-track animated captions, preserved original audio (and silent video support),
 * and automatic temporary memory cleanup.
 */
export async function exportCaptionedVideo(
  videoMeta: VideoMetadata,
  segments: CaptionSegment[],
  style: CaptionStyle,
  config: ExportConfig,
  signal: AbortSignal,
  onProgress: (progress: ExportProgress) => void,
  tracks?: SubtitleTrack[],
  rawAudioSettings?: AudioSettings
): Promise<ExportProgress> {
  if (signal.aborted) {
    throw new Error('EXPORT_CANCELLED');
  }

  const audioSettings = sanitizeAudioSettings(rawAudioSettings ?? DEFAULT_AUDIO_SETTINGS);
  const env = detectBrowserExportEnvironment();
  const targetFps = resolveExportFps(config.fps, videoMeta.detectedFps);
  const qualitySpec = getQualityPresetSpec(config.quality);

  const { width, height } = computeTargetDimensions(
    videoMeta.width,
    videoMeta.height,
    config.resolution,
    config.aspectRatio,
    config.customWidth,
    config.customHeight
  );

  const shortSide = Math.min(width, height);
  if (shortSide > env.maxRecommendedShortSide) {
    throw new ExportEngineError(
      `${width}×${height} exceeds this device's safe browser rendering memory limit (${env.maxRecommendedShortSide}p max).`,
      buildDownshiftSuggestion(config, width, height, targetFps)
    );
  }

  onProgress({
    status: 'preparing',
    progress: 2,
    stageLabel: 'Preparing Engine',
    message: `Loading typography & preparing ${width}×${height} @ ${targetFps} FPS render pipeline...`,
  });

  // Ensure selected library or custom uploaded FontFace typography is loaded before Frame 0
  try {
    if (config.includeCaptions && style.fontFamily) {
      await ensureFontLoaded(style.fontFamily, style.fontWeight, style.italic, 2400);
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1800)),
      ]);
    }
  } catch {
    // Non-fatal if Font Loading API is unavailable
  }

  if (signal.aborted) {
    throw new Error('EXPORT_CANCELLED');
  }

  const preferNativeMp4Direct = env.isMobile && config.format === 'mp4' && env.hasNativeMp4Recorder;
  const { mimeType, isNativeMp4 } = getBestRecorderMimeType(config.format, preferNativeMp4Direct);

  // Stream source directly from disk-backed Blob URL (never loads entire source video into RAM)
  const video = document.createElement('video');
  video.src = videoMeta.url;
  video.crossOrigin = 'anonymous';
  video.playsInline = true;
  video.muted = false;
  video.preload = 'auto';

  const detachVideo = () => {
    try {
      video.pause();
      video.onended = null;
      video.onloadeddata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    } catch {
      // ignore
    }
  };

  try {
    if (video.readyState < 2) {
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          video.onloadeddata = null;
          video.onerror = null;
          reject(new Error('EXPORT_CANCELLED'));
        };
        if (signal.aborted) {
          onAbort();
          return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        video.onloadeddata = () => {
          signal.removeEventListener('abort', onAbort);
          resolve();
        };
        video.onerror = () => {
          signal.removeEventListener('abort', onAbort);
          reject(
            new ExportEngineError(
              'Your browser could not decode the source video stream for export. Verify the source video uses a browser-supported codec (H.264 MP4 or VP9 WebM).'
            )
          );
        };
      });
    }
  } catch (err) {
    detachVideo();
    throw err;
  }

  if (signal.aborted) {
    detachVideo();
    throw new Error('EXPORT_CANCELLED');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    detachVideo();
    canvas.width = 0;
    canvas.height = 0;
    throw new ExportEngineError(
      `Your browser could not allocate a ${width}×${height} 2D rendering canvas due to GPU/RAM limits.`,
      buildDownshiftSuggestion(config, width, height, targetFps)
    );
  }

  const canvasStream = canvas.captureStream(targetFps);
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  let audioCtx: AudioContext | null = null;
  let exportGainNode: GainNode | null = null;
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  const sourceHasAudio = detectVideoElementHasAudio(video, videoMeta.hasAudio);
  const exportWithAudio = willExportAudioTrack(audioSettings, sourceHasAudio);
  const exportDuration = Math.max(0.1, videoMeta.duration || video.duration || 1);
  const audioPlan = describeAudioExportPlan(audioSettings, sourceHasAudio, exportDuration);
  let capturedAudioTrack = false;

  if (exportWithAudio && AudioCtx) {
    try {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      const sourceNode = audioCtx.createMediaElementSource(video);
      const gainNode = audioCtx.createGain();
      gainNode.gain.value = computeEffectiveGainAtTime(0, exportDuration, audioSettings);

      const limiter = audioCtx.createDynamicsCompressor();
      limiter.threshold.value = -1.5;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.06;

      const destNode = audioCtx.createMediaStreamDestination();
      sourceNode.connect(gainNode);
      if (audioSettings.volume > 100) {
        gainNode.connect(limiter);
        limiter.connect(destNode);
      } else {
        gainNode.connect(destNode);
      }

      // Silent monitor sink keeps clock advancing without double-playing through user speakers
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;
      sourceNode.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      exportGainNode = gainNode;
      const audioTracks = destNode.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        combinedTracks.push(...audioTracks);
        capturedAudioTrack = true;
      }
    } catch {
      // Silent video or Web Audio unavailable — proceed cleanly as video-only
      capturedAudioTrack = false;
      exportGainNode = null;
    }
  } else {
    video.muted = true;
  }

  const combinedStream = new MediaStream(combinedTracks);
  const { videoBitrateBps, audioBitrateBps } = computeTargetBitrates(
    width,
    height,
    targetFps,
    config.quality,
    config.format,
    capturedAudioTrack
  );

  // When FFmpeg will re-encode to MP4, capture an extra-clean high-headroom intermediate stream
  const willUseFFmpeg =
    config.format === 'mp4' && env.hasWasm && !preferNativeMp4Direct;
  const captureVideoBitrate = willUseFFmpeg
    ? Math.min(35_000_000, Math.round(videoBitrateBps * 1.25))
    : videoBitrateBps;

  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: captureVideoBitrate,
    audioBitsPerSecond: Math.max(128_000, audioBitrateBps || qualitySpec.audioBitrateBps),
  };
  if (mimeType) {
    recorderOptions.mimeType = mimeType;
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, recorderOptions);
  } catch {
    detachVideo();
    combinedTracks.forEach((t) => t.stop());
    audioCtx?.close().catch(() => {});
    canvas.width = 0;
    canvas.height = 0;
    throw new ExportEngineError(
      `Your browser's hardware video encoder could not start at ${width}×${height} @ ${targetFps} FPS.`,
      buildDownshiftSuggestion(config, width, height, targetFps)
    );
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const srcW = video.videoWidth || videoMeta.width || width;
  const srcH = video.videoHeight || videoMeta.height || height;

  let rafId = 0;
  let vfcId = 0;
  let stopped = false;

  const videoWithRvfc = video as HTMLVideoElement & {
    requestVideoFrameCallback?: (cb: () => void) => number;
    cancelVideoFrameCallback?: (id: number) => void;
  };

  const releaseCaptureResources = () => {
    stopped = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (vfcId && videoWithRvfc.cancelVideoFrameCallback) {
      try {
        videoWithRvfc.cancelVideoFrameCallback(vfcId);
      } catch {
        // ignore
      }
      vfcId = 0;
    }
    detachVideo();
    combinedTracks.forEach((t) => t.stop());
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    canvas.width = 0;
    canvas.height = 0;
  };

  const syncExportAudioGain = (timeSec: number, immediate = false) => {
    if (!exportGainNode || !audioCtx) return;
    const targetGain = computeEffectiveGainAtTime(timeSec, exportDuration, audioSettings);
    const now = audioCtx.currentTime;
    try {
      if (immediate) {
        exportGainNode.gain.cancelScheduledValues(now);
        exportGainNode.gain.setValueAtTime(targetGain, now);
      } else {
        exportGainNode.gain.setTargetAtTime(targetGain, now, 0.012);
      }
    } catch {
      exportGainNode.gain.value = targetGain;
    }
  };

  const renderCompositeFrame = () => {
    if (exportWithAudio) {
      syncExportAudioGain(video.currentTime, false);
    }

    drawVideoFrameWithFraming(
      ctx,
      video,
      srcW,
      srcH,
      width,
      height,
      config.fitMode,
      config.backgroundColor,
      config.blurIntensity
    );

    if (config.includeCaptions) {
      renderMultiTrackCaptionsToCanvas(
        ctx,
        width,
        height,
        segments,
        tracks,
        style,
        video.currentTime
      );
    }
  };

  let recordedBlob: Blob | null = null;
  try {
    recordedBlob = await new Promise<Blob>((resolve, reject) => {
      const onAbort = () => {
        recorder.ondataavailable = null;
        recorder.onerror = null;
        recorder.onstop = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
        chunks.length = 0;
        releaseCaptureResources();
        reject(new Error('EXPORT_CANCELLED'));
      };
      signal.addEventListener('abort', onAbort, { once: true });

      recorder.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        chunks.length = 0;
        releaseCaptureResources();
        reject(
          new ExportEngineError(
            `Browser video encoder stopped due to device memory or hardware limits at ${width}×${height} @ ${targetFps} FPS.`,
            buildDownshiftSuggestion(config, width, height, targetFps)
          )
        );
      };

      recorder.onstop = () => {
        signal.removeEventListener('abort', onAbort);
        releaseCaptureResources();
        if (signal.aborted) {
          chunks.length = 0;
          reject(new Error('EXPORT_CANCELLED'));
          return;
        }
        const outType = mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: outType });
        chunks.length = 0;
        resolve(blob);
      };

      const maxRenderPct = willUseFFmpeg ? 62 : 98;
      let lastReportMs = 0;

      const tickRender = () => {
        if (stopped) return;
        renderCompositeFrame();

        const nowMs = performance.now();
        if (nowMs - lastReportMs >= 120) {
          lastReportMs = nowMs;
          const dur = Math.max(0.1, videoMeta.duration || video.duration || 1);
          const ratio = Math.min(1, video.currentTime / dur);
          const pct = Math.max(5, Math.round(ratio * maxRenderPct));
          onProgress({
            status: 'rendering',
            progress: pct,
            stageLabel: 'Rendering Frames & Captions',
            message: `Rendering ${width}×${height} @ ${targetFps} FPS (${Math.round(ratio * 100)}%)...`,
          });
        }

        if (!video.ended && !video.paused) {
          rafId = requestAnimationFrame(tickRender);
        }
      };

      const onVideoFrame = () => {
        if (stopped) return;
        renderCompositeFrame();
        if (!video.ended && !video.paused && videoWithRvfc.requestVideoFrameCallback) {
          vfcId = videoWithRvfc.requestVideoFrameCallback(onVideoFrame);
        }
      };

      video.onended = () => {
        renderCompositeFrame();
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      video.currentTime = 0;
      if (exportWithAudio) {
        syncExportAudioGain(0, true);
      }
      renderCompositeFrame();
      recorder.start(1000);
      video
        .play()
        .then(() => {
          rafId = requestAnimationFrame(tickRender);
          if (videoWithRvfc.requestVideoFrameCallback) {
            vfcId = videoWithRvfc.requestVideoFrameCallback(onVideoFrame);
          }
        })
        .catch((err) => {
          signal.removeEventListener('abort', onAbort);
          chunks.length = 0;
          releaseCaptureResources();
          reject(
            new ExportEngineError(
              `Unable to start local video playback for rendering: ${err?.message || err}`
            )
          );
        });
    });
  } catch (err) {
    chunks.length = 0;
    releaseCaptureResources();
    throw err;
  }

  if (signal.aborted || !recordedBlob) {
    recordedBlob = null;
    throw new Error('EXPORT_CANCELLED');
  }

  const baseName = videoMeta.name.replace(/\.[^/.]+$/, '') || 'ilovecaptions-video';
  const ratioSlug =
    config.aspectRatio === 'original' || config.aspectRatio === 'custom'
      ? `${width}x${height}`
      : config.aspectRatio.replace(':', 'x');

  // Direct WebM export OR Mobile Hardware Native MP4 export
  if (config.format === 'webm' || !willUseFFmpeg) {
    const ext = isNativeMp4 && config.format === 'mp4' ? 'mp4' : 'webm';
    const finalMime = ext === 'mp4' ? 'video/mp4' : 'video/webm';
    const outputUrl = URL.createObjectURL(recordedBlob);
    const sizeBytes = recordedBlob.size;
    recordedBlob = null;

    const result: ExportProgress = {
      status: 'completed',
      progress: 100,
      stageLabel: 'Ready to Download',
      message: `Export complete (${ext.toUpperCase()} · ${width}×${height} · ${targetFps} FPS · ${audioPlan.shortLabel}). Temporary buffers released.`,
      outputUrl,
      outputFilename: `${baseName}-${ratioSlug}-${targetFps}fps-captioned.${ext}`,
      outputMimeType: finalMime,
      outputSizeBytes: sizeBytes,
      outputWidth: width,
      outputHeight: height,
      outputFps: targetFps,
      audioPreserved: capturedAudioTrack && exportWithAudio,
      audioSummary: capturedAudioTrack && exportWithAudio ? audioPlan.shortLabel : 'Video only (No audio)',
      engineUsed: ext === 'mp4' ? 'native-mp4' : 'webm-direct',
      usedFallbackFormat: config.format === 'mp4' && ext !== 'mp4',
    };
    onProgress(result);
    return result;
  }

  // FFmpeg.wasm Worker H.264/AAC MP4 packaging with original audio & exact CFR frame rate
  try {
    onProgress({
      status: 'encoding-mp4',
      progress: 65,
      stageLabel: 'Encoding MP4 (FFmpeg.wasm)',
      message: `Packaging ${width}×${height} @ ${targetFps} FPS H.264 MP4 locally via Web Worker...`,
    });

    const { blob: mp4Blob, audioPreserved } = await packageMp4WithFFmpeg({
      recordedBlob,
      recordedIsMp4: isNativeMp4,
      sourceFile: videoMeta.file,
      durationSec: exportDuration,
      targetFps,
      config,
      audioSettings,
      exportWithAudio,
      signal,
      onProgress: (ffPct, ffMsg) => {
        onProgress({
          status: 'encoding-mp4',
          progress: 65 + Math.round(ffPct * 0.34),
          stageLabel: 'Encoding MP4 (FFmpeg.wasm)',
          message: ffMsg,
        });
      },
    });

    // Release intermediate recorded blob immediately before returning final MP4 URL
    recordedBlob = null;
    const outputUrl = URL.createObjectURL(mp4Blob);
    const finalAudioIntact = exportWithAudio && sourceHasAudio && audioPreserved;
    const result: ExportProgress = {
      status: 'completed',
      progress: 100,
      stageLabel: 'MP4 Ready to Download',
      message: `MP4 export complete (${width}×${height} · ${targetFps} FPS · ${qualitySpec.label} · ${finalAudioIntact ? audioPlan.shortLabel : 'Video only'}). Temporary buffers released.`,
      outputUrl,
      outputFilename: `${baseName}-${ratioSlug}-${targetFps}fps-captioned.mp4`,
      outputMimeType: 'video/mp4',
      outputSizeBytes: mp4Blob.size,
      outputWidth: width,
      outputHeight: height,
      outputFps: targetFps,
      audioPreserved: finalAudioIntact,
      audioSummary: finalAudioIntact ? audioPlan.shortLabel : 'Video only (No audio)',
      engineUsed: 'ffmpeg-wasm-mp4',
      usedFallbackFormat: false,
    };
    onProgress(result);
    return result;
  } catch (err) {
    if (signal.aborted || (err instanceof Error && err.message === 'EXPORT_CANCELLED')) {
      recordedBlob = null;
      throw new Error('EXPORT_CANCELLED');
    }

    if (!recordedBlob) {
      throw err;
    }

    // Preserve the already-rendered video cleanly so user never loses work!
    const fallbackExt = isNativeMp4 ? 'mp4' : 'webm';
    const fallbackMime = isNativeMp4 ? 'video/mp4' : 'video/webm';
    const fallbackUrl = URL.createObjectURL(recordedBlob);
    const fallbackSize = recordedBlob.size;
    recordedBlob = null;

    const fallbackAudioIntact = capturedAudioTrack && exportWithAudio;
    const result: ExportProgress = {
      status: 'completed',
      progress: 100,
      stageLabel: isNativeMp4 ? 'MP4 Ready (Native Engine)' : 'WebM Fallback Ready',
      message: isNativeMp4
        ? `FFmpeg.wasm was unavailable or exceeded WASM RAM, so your hardware-encoded MP4 (${width}×${height}) was preserved directly with your captions and audio settings intact.`
        : `FFmpeg.wasm MP4 packaging exceeded browser WASM memory or could not load offline, so your rendered video (${width}×${height}) was preserved directly in WebM format with your captions and audio settings intact.`,
      outputUrl: fallbackUrl,
      outputFilename: `${baseName}-${ratioSlug}-${targetFps}fps-captioned.${fallbackExt}`,
      outputMimeType: fallbackMime,
      outputSizeBytes: fallbackSize,
      outputWidth: width,
      outputHeight: height,
      outputFps: targetFps,
      audioPreserved: fallbackAudioIntact,
      audioSummary: fallbackAudioIntact ? audioPlan.shortLabel : 'Video only (No audio)',
      engineUsed: isNativeMp4 ? 'native-mp4' : 'webm-direct',
      usedFallbackFormat: !isNativeMp4,
    };
    onProgress(result);
    return result;
  }
}
