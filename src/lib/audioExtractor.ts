import { VideoMetadata } from '../types/caption';

// No artificial file size limits: actual support depends strictly on the user's browser and device resources.
export const SUPPORTED_VIDEO_EXTENSIONS = [
  '.mp4',
  '.mov',
  '.webm',
  '.m4v',
  '.mkv',
  '.ogg',
  '.ogv',
  '.avi',
  '.3gp',
];

// Threshold above which we bypass full-file ArrayBuffer reads and use zero-copy chunked streaming instead
export const DIRECT_DECODE_THRESHOLD_BYTES = 80 * 1024 * 1024; // 80 MB
export const AUDIO_CHUNK_SECONDS = 28; // Under Whisper's 30s attention window for accurate timestamps & low RAM
export const WHISPER_SAMPLE_RATE = 16000;

export function validateVideoFile(file: File): string | null {
  if (!file) return 'No video file selected.';

  const lowerName = file.name.toLowerCase();
  const hasSupportedExt = SUPPORTED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasVideoMime = file.type.startsWith('video/');

  if (!hasVideoMime && !hasSupportedExt) {
    return 'Unsupported file format. Please choose a video file supported by your browser (such as MP4, MOV, WebM, M4V, or MKV).';
  }

  if (file.size === 0) {
    return 'The selected video file is empty (0 bytes).';
  }

  // No arbitrary maximum file size check — large files are handled incrementally via File API & streaming.
  return null;
}

export function formatBytes(bytes: number): string {
  if (!isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDuration(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface DeviceResourceHint {
  deviceMemoryGB: number | null;
  willUseChunkedStreaming: boolean;
  note: string | null;
}

/**
 * Inspects non-blocking device hints so the UI can explain processing mode transparently
 * without ever rejecting or restricting files.
 */
export function getDeviceResourceHint(fileSizeBytes: number, durationSeconds: number): DeviceResourceHint {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const deviceMemoryGB = typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null;
  const willUseChunkedStreaming =
    fileSizeBytes > DIRECT_DECODE_THRESHOLD_BYTES || durationSeconds > 600;

  let note: string | null = null;
  if (fileSizeBytes >= 1024 * 1024 * 1024 || durationSeconds >= 1800) {
    note =
      'Large or long-duration video detected. I Love Captions automatically uses chunk-based streaming extraction so the full file is never loaded into RAM at once.';
  } else if (deviceMemoryGB !== null && deviceMemoryGB <= 4 && fileSizeBytes > 250 * 1024 * 1024) {
    note = `This device reports ~${deviceMemoryGB} GB RAM. Chunked streaming will be used for transcription; for burned-in export, 720p or WebM provides the smoothest memory headroom.`;
  }

  return {
    deviceMemoryGB,
    willUseChunkedStreaming,
    note,
  };
}

/**
 * Reads local video metadata and captures a lightweight preview thumbnail directly from a
 * disk-backed Blob URL (URL.createObjectURL) without loading the video file into RAM.
 */
export async function extractVideoMetadata(
  file: File,
  onProgress?: (percent: number) => void
): Promise<VideoMetadata> {
  const validationError = validateVideoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.(15);
  const url = URL.createObjectURL(file);

  return new Promise<VideoMetadata>((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const detachTempVideo = () => {
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // ignore cleanup errors
      }
    };

    const timeout = window.setTimeout(() => {
      detachTempVideo();
      URL.revokeObjectURL(url);
      reject(
        new Error(
          'Timed out reading video metadata. Your browser may not support this container or codec (such as HEVC/H.265 or ProRes). Standard H.264 MP4 or VP9 WebM works across all modern browsers.'
        )
      );
    }, 30000);

    video.onerror = () => {
      window.clearTimeout(timeout);
      detachTempVideo();
      URL.revokeObjectURL(url);
      reject(
        new Error(
          'Your browser could not decode this video file. This is usually caused by an unsupported codec (e.g. HEVC/H.265, AV1, or AC-3 audio) rather than file size. Try a browser-supported codec like H.264 MP4 or VP9 WebM.'
        )
      );
    };

    video.onloadedmetadata = () => {
      onProgress?.(55);
      const duration = isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;

      // Seek to a small offset for a clean thumbnail frame (minimal disk read)
      const seekTarget = duration > 1 ? Math.min(1, duration * 0.1) : 0;
      try {
        video.currentTime = seekTarget;
      } catch {
        window.clearTimeout(timeout);
        detachTempVideo();
        onProgress?.(100);
        resolve({
          file,
          url,
          name: file.name,
          sizeBytes: file.size,
          duration,
          width,
          height,
          mimeType: file.type || 'video/mp4',
          thumbnailDataUrl: '',
        });
      }
    };

    video.onseeked = () => {
      window.clearTimeout(timeout);
      onProgress?.(85);
      let thumbnailDataUrl = '';
      try {
        const canvas = document.createElement('canvas');
        const targetW = Math.min(480, video.videoWidth || 480);
        const ratio = (video.videoHeight || 270) / (video.videoWidth || 480);
        canvas.width = targetW;
        canvas.height = Math.max(120, Math.round(targetW * ratio));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.8);
        }
        // Release temporary thumbnail canvas memory immediately
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        thumbnailDataUrl = '';
      }

      const duration = isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;

      // Non-blocking best-effort audio track presence detection
      const vExt = video as HTMLVideoElement & {
        mozHasAudio?: boolean;
        webkitAudioDecodedByteCount?: number;
        audioTracks?: { length: number };
      };
      let hasAudio: boolean | undefined;
      if (typeof vExt.mozHasAudio === 'boolean') {
        hasAudio = vExt.mozHasAudio;
      } else if (vExt.audioTracks && typeof vExt.audioTracks.length === 'number') {
        hasAudio = vExt.audioTracks.length > 0;
      } else if (typeof vExt.webkitAudioDecodedByteCount === 'number' && vExt.webkitAudioDecodedByteCount > 0) {
        hasAudio = true;
      }

      detachTempVideo();
      onProgress?.(100);
      resolve({
        file,
        url,
        name: file.name,
        sizeBytes: file.size,
        duration,
        width,
        height,
        mimeType: file.type || 'video/mp4',
        thumbnailDataUrl,
        hasAudio,
      });
    };
  });
}

export interface AudioChunkPayload {
  chunkIndex: number;
  totalChunks: number;
  offsetSeconds: number;
  chunkDuration: number;
  totalDuration: number;
  samples: Float32Array;
  mode: 'direct' | 'workerfs-chunked' | 'stream-capture';
}

export interface ChunkedAudioExtractorOptions {
  file: File;
  knownDuration: number;
  startChunkIndex?: number;
  chunkSeconds?: number;
  signal: AbortSignal;
  onStatus?: (message: string, mode: 'direct' | 'workerfs-chunked' | 'stream-capture') => void;
  onChunk: (chunk: AudioChunkPayload) => Promise<void>;
}

function checkAborted(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new Error('TRANSCRIPTION_CANCELLED');
  }
}

/**
 * Downsamples an interleaved or planar Float32Array PCM buffer to 16kHz mono via linear interpolation.
 * Used by streaming media capture so no OfflineAudioContext full-duration buffer is needed.
 */
function resampleTo16kMono(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === WHISPER_SAMPLE_RATE || input.length === 0) {
    return input;
  }
  const ratio = inputSampleRate / WHISPER_SAMPLE_RATE;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcIdx - idx0;
    out[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return out;
}

/**
 * Tier 1: Direct Web Audio decode for compact files (<= 80 MB & <= 10 min).
 * Avoids double-buffering (.slice(0)) and yields 28s chunks incrementally to keep worker RAM flat.
 */
async function extractChunksViaDirectWebAudio(opts: ChunkedAudioExtractorOptions): Promise<void> {
  const { file, startChunkIndex = 0, chunkSeconds = AUDIO_CHUNK_SECONDS, signal, onStatus, onChunk } =
    opts;

  checkAborted(signal);
  onStatus?.('Decoding audio track locally with Web Audio...', 'direct');

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('WEB_AUDIO_UNAVAILABLE');
  }

  let arrayBuffer: ArrayBuffer | null = await file.arrayBuffer();
  checkAborted(signal);

  const audioCtx = new AudioCtx();
  let decoded: AudioBuffer | null = null;
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuffer);
    // Allow GC to reclaim raw encoded file bytes immediately after decode
    arrayBuffer = null;
  } finally {
    await audioCtx.close().catch(() => {});
  }

  checkAborted(signal);
  if (!decoded || decoded.duration <= 0.1 || decoded.numberOfChannels === 0) {
    throw new Error('NO_AUDIO_TRACK');
  }

  const totalDuration = decoded.duration;
  const totalChunks = Math.max(1, Math.ceil(totalDuration / chunkSeconds));
  const srcRate = decoded.sampleRate;
  const numChannels = decoded.numberOfChannels;

  // Mix down & resample chunk-by-chunk (never allocates a second full-video OfflineAudioContext)
  for (let idx = startChunkIndex; idx < totalChunks; idx++) {
    checkAborted(signal);
    const offsetSeconds = idx * chunkSeconds;
    const chunkDuration = Math.min(chunkSeconds, Math.max(0, totalDuration - offsetSeconds));
    if (chunkDuration <= 0.05) break;

    const startSample = Math.floor(offsetSeconds * srcRate);
    const endSample = Math.min(decoded.length, Math.ceil((offsetSeconds + chunkDuration) * srcRate));
    const frameCount = Math.max(0, endSample - startSample);
    if (frameCount === 0) break;

    const monoChunk = new Float32Array(frameCount);
    for (let ch = 0; ch < numChannels; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        monoChunk[i] += chData[startSample + i] / numChannels;
      }
    }

    const resampled = resampleTo16kMono(monoChunk, srcRate);
    await onChunk({
      chunkIndex: idx,
      totalChunks,
      offsetSeconds,
      chunkDuration,
      totalDuration,
      samples: resampled,
      mode: 'direct',
    });
  }

  decoded = null;
}

/**
 * Tier 2: Zero-copy WORKERFS chunked extraction using FFmpeg WebAssembly.
 * Mounts the File directly from disk via Emscripten WORKERFS (reads slices incrementally —
 * NEVER loads multi-GB videos into RAM!) and extracts one 28-second 16kHz mono PCM chunk at a time.
 */
async function extractChunksViaWorkerFS(opts: ChunkedAudioExtractorOptions): Promise<void> {
  const {
    file,
    knownDuration,
    startChunkIndex = 0,
    chunkSeconds = AUDIO_CHUNK_SECONDS,
    signal,
    onStatus,
    onChunk,
  } = opts;

  checkAborted(signal);
  onStatus?.(
    `Initializing zero-copy chunked audio reader for ${formatBytes(file.size)} video...`,
    'workerfs-chunked'
  );

  const [{ FFmpeg }, { getFFmpegCoreUrls }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('./ffmpegCore'),
  ]);
  checkAborted(signal);

  const ffmpeg = new FFmpeg();
  const abortHandler = () => {
    try {
      ffmpeg.terminate();
    } catch {
      // ignore
    }
  };
  signal.addEventListener('abort', abortHandler, { once: true });

  const mountDir = '/cf_input';
  const chunkOutFile = 'cf_audio_chunk.pcm';

  try {
    const { coreURL, wasmURL } = await getFFmpegCoreUrls();
    await ffmpeg.load({ coreURL, wasmURL });
    checkAborted(signal);

    await ffmpeg.createDir(mountDir);
    // WORKERFS mounts the browser File object directly without copying bytes into RAM
    await ffmpeg.mount(
      'WORKERFS' as Parameters<typeof ffmpeg.mount>[0],
      { files: [file] },
      mountDir
    );
    const mountedPath = `${mountDir}/${file.name}`;

    const totalDuration = Math.max(0.2, knownDuration || 0);
    const totalChunks = Math.max(1, Math.ceil(totalDuration / chunkSeconds));

    for (let idx = startChunkIndex; idx < totalChunks; idx++) {
      checkAborted(signal);
      const offsetSeconds = idx * chunkSeconds;
      const chunkDuration = Math.min(chunkSeconds, Math.max(0, totalDuration - offsetSeconds));
      if (chunkDuration <= 0.05) break;

      onStatus?.(
        `Streaming audio segment ${idx + 1} of ${totalChunks} (${formatDuration(offsetSeconds)} – ${formatDuration(offsetSeconds + chunkDuration)}) without loading full file into RAM...`,
        'workerfs-chunked'
      );

      // Fast input seeking (-ss before -i) reads only the target time range from disk via WORKERFS!
      const exitCode = await ffmpeg.exec([
        '-ss',
        offsetSeconds.toFixed(3),
        '-t',
        chunkDuration.toFixed(3),
        '-i',
        mountedPath,
        '-vn',
        '-sn',
        '-dn',
        '-ac',
        '1',
        '-ar',
        String(WHISPER_SAMPLE_RATE),
        '-f',
        'f32le',
        '-y',
        chunkOutFile,
      ]);

      checkAborted(signal);

      if (exitCode !== 0) {
        if (idx === startChunkIndex) {
          throw new Error('FFMPEG_NO_AUDIO_OR_CODEC');
        }
        break;
      }

      const rawBytes = await ffmpeg.readFile(chunkOutFile);
      await ffmpeg.deleteFile(chunkOutFile).catch(() => {});

      const uint8 =
        rawBytes instanceof Uint8Array
          ? rawBytes
          : new TextEncoder().encode(String(rawBytes));

      // Align byteLength cleanly to 4-byte Float32 boundaries
      const alignedByteLen = uint8.byteLength - (uint8.byteLength % 4);
      if (alignedByteLen < 4) {
        if (idx === startChunkIndex) {
          throw new Error('NO_AUDIO_TRACK');
        }
        break;
      }

      const copyBuffer = new ArrayBuffer(alignedByteLen);
      new Uint8Array(copyBuffer).set(uint8.subarray(0, alignedByteLen));
      const samples = new Float32Array(copyBuffer);

      await onChunk({
        chunkIndex: idx,
        totalChunks,
        offsetSeconds,
        chunkDuration,
        totalDuration,
        samples,
        mode: 'workerfs-chunked',
      });
    }
  } finally {
    signal.removeEventListener('abort', abortHandler);
    try {
      await ffmpeg.deleteFile(chunkOutFile).catch(() => {});
      await ffmpeg.unmount(mountDir).catch(() => {});
      ffmpeg.terminate();
    } catch {
      // ignore cleanup
    }
  }
}

/**
 * Tier 3: Zero-copy disk-backed HTML5 <video> + Web Audio streaming capture fallback
 * (used only if FFmpeg WORKERFS cannot load in offline/restricted environments on large files).
 */
async function extractChunksViaStreamingCapture(opts: ChunkedAudioExtractorOptions): Promise<void> {
  const {
    file,
    knownDuration,
    startChunkIndex = 0,
    chunkSeconds = AUDIO_CHUNK_SECONDS,
    signal,
    onStatus,
    onChunk,
  } = opts;

  checkAborted(signal);
  onStatus?.(
    'Streaming audio directly from disk via browser media pipeline (low-memory mode)...',
    'stream-capture'
  );

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is unavailable in this browser.');
  }

  const blobUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = blobUrl;
  video.crossOrigin = 'anonymous';
  video.playsInline = true;
  video.muted = false;
  video.preload = 'auto';

  const audioCtx = new AudioCtx();
  let processor: ScriptProcessorNode | null = null;
  let sourceNode: MediaElementAudioSourceNode | null = null;

  const cleanup = () => {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // ignore
    }
    try {
      processor?.disconnect();
      sourceNode?.disconnect();
    } catch {
      // ignore
    }
    audioCtx.close().catch(() => {});
    URL.revokeObjectURL(blobUrl);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error('Browser could not stream audio from this video codec.'));
    });
    checkAborted(signal);

    const totalDuration = Math.max(
      0.2,
      isFinite(video.duration) && video.duration > 0 ? video.duration : knownDuration
    );
    const totalChunks = Math.max(1, Math.ceil(totalDuration / chunkSeconds));
    const startOffset = startChunkIndex * chunkSeconds;
    if (startOffset > 0 && startOffset < totalDuration) {
      video.currentTime = startOffset;
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
      });
    }

    sourceNode = audioCtx.createMediaElementSource(video);
    processor = audioCtx.createScriptProcessor(4096, 1, 1);
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;

    sourceNode.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);

    const inputRate = audioCtx.sampleRate;
    const samplesPerChunk = Math.floor(chunkSeconds * inputRate);
    let collectedBlocks: Float32Array[] = [];
    let collectedCount = 0;
    let currentChunkIdx = startChunkIndex;

    const flushCapturedChunk = async () => {
      if (collectedCount === 0) return;
      const merged = new Float32Array(collectedCount);
      let pos = 0;
      for (const blk of collectedBlocks) {
        merged.set(blk, pos);
        pos += blk.length;
      }
      collectedBlocks = [];
      collectedCount = 0;

      const offsetSeconds = currentChunkIdx * chunkSeconds;
      const chunkDuration = Math.min(chunkSeconds, Math.max(0.1, totalDuration - offsetSeconds));
      const resampled = resampleTo16kMono(merged, inputRate);
      const idx = currentChunkIdx;
      currentChunkIdx += 1;

      await onChunk({
        chunkIndex: idx,
        totalChunks,
        offsetSeconds,
        chunkDuration,
        totalDuration,
        samples: resampled,
        mode: 'stream-capture',
      });
    };

    const pendingFlushes: Promise<void>[] = [];
    let firstFlushError: unknown = null;

    processor.onaudioprocess = (ev) => {
      if (signal.aborted || firstFlushError) return;
      const ch0 = ev.inputBuffer.getChannelData(0);
      const copy = new Float32Array(ch0.length);
      copy.set(ch0);
      collectedBlocks.push(copy);
      collectedCount += copy.length;

      if (collectedCount >= samplesPerChunk) {
        video.pause();
        const p = flushCapturedChunk()
          .then(() => {
            if (!signal.aborted && !firstFlushError && !video.ended) {
              video.play().catch(() => {});
            }
          })
          .catch((err) => {
            if (!firstFlushError) firstFlushError = err;
            try {
              video.pause();
            } catch {
              // ignore
            }
          });
        pendingFlushes.push(p);
      }
    };

    await new Promise<void>((resolve, reject) => {
      const onAbort = () => reject(new Error('TRANSCRIPTION_CANCELLED'));
      signal.addEventListener('abort', onAbort, { once: true });

      video.onended = () => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      };
      video.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        reject(new Error('Playback stream interrupted while extracting audio.'));
      };

      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      video.play().catch((err) => {
        signal.removeEventListener('abort', onAbort);
        reject(new Error(`Unable to stream audio from video: ${err?.message || err}`));
      });
    });

    await Promise.all(pendingFlushes);
    if (firstFlushError) throw firstFlushError;
    checkAborted(signal);
    await flushCapturedChunk();
  } finally {
    cleanup();
  }
}

/**
 * Unified unrestricted audio extraction pipeline:
 * - Compact files (<= 80 MB & <= 10 min): Fast direct Web Audio decode in chunks, falling back to WORKERFS on error.
 * - Large / long-duration videos (any size, including multi-GB): Zero-copy WORKERFS chunked FFmpeg streaming
 *   so the entire video is NEVER loaded into memory, with streaming Web Audio capture as offline fallback.
 */
export async function streamAudioChunks16kMono(
  opts: ChunkedAudioExtractorOptions
): Promise<void> {
  const { file, knownDuration, signal } = opts;
  const preferDirect =
    file.size <= DIRECT_DECODE_THRESHOLD_BYTES && (knownDuration || 0) <= 600;

  if (preferDirect) {
    try {
      await extractChunksViaDirectWebAudio(opts);
      return;
    } catch (err) {
      if (signal.aborted || (err instanceof Error && err.message === 'TRANSCRIPTION_CANCELLED')) {
        throw new Error('TRANSCRIPTION_CANCELLED');
      }
      if (err instanceof Error && err.message === 'NO_AUDIO_TRACK') {
        throw new Error('This video does not contain a detectable audio track.');
      }
      // Fall through to WORKERFS chunked extraction for tricky containers/codecs or tight memory
    }
  }

  try {
    await extractChunksViaWorkerFS(opts);
    return;
  } catch (err) {
    if (signal.aborted || (err instanceof Error && err.message === 'TRANSCRIPTION_CANCELLED')) {
      throw new Error('TRANSCRIPTION_CANCELLED');
    }
    if (err instanceof Error && err.message === 'NO_AUDIO_TRACK') {
      throw new Error('This video does not contain a detectable audio track.');
    }
    // If FFmpeg WASM CDN is unavailable or fails on this device, fall back to disk-backed streaming capture
    try {
      await extractChunksViaStreamingCapture(opts);
    } catch (fallbackErr) {
      if (
        signal.aborted ||
        (fallbackErr instanceof Error && fallbackErr.message === 'TRANSCRIPTION_CANCELLED')
      ) {
        throw new Error('TRANSCRIPTION_CANCELLED');
      }
      throw new Error(
        'Unable to extract spoken audio from this file due to browser codec or device memory constraints. Ensure the video has an AAC, MP3, Opus, or PCM audio track, or import an existing SRT/VTT subtitle file.'
      );
    }
  }
}
