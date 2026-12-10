import {
  DIRECT_DECODE_THRESHOLD_BYTES,
  streamAudioChunks16kMono,
} from './audioExtractor';

export interface WaveformData {
  peaks: Float32Array;
  duration: number;
  status: 'idle' | 'generating' | 'ready' | 'unavailable';
  progress: number;
}

const DEFAULT_BIN_COUNT = 1200;

/**
 * Generates a synchronized local audio waveform off the main thread using a Web Worker.
 * - For compact files (<= 80 MB & <= 10 min): single fast Web Audio decode + zero-copy transfer to worker.
 * - For large/long files: incremental chunked streaming via streamAudioChunks16kMono into worker bins
 *   (never loads multi-GB videos into RAM!).
 * - Releases worker and temporary buffers immediately upon completion or abort.
 */
export async function generateAudioWaveform(
  file: File,
  duration: number,
  signal: AbortSignal,
  onUpdate: (data: WaveformData) => void
): Promise<WaveformData> {
  const safeDuration = Math.max(0.5, duration || 1);
  // Adaptive bin count so even 60+ minute timelines stay detailed when zoomed
  const binCount = Math.min(2400, Math.max(DEFAULT_BIN_COUNT, Math.round(safeDuration * 8)));

  onUpdate({
    peaks: new Float32Array(binCount),
    duration: safeDuration,
    status: 'generating',
    progress: 5,
  });

  if (signal.aborted) {
    return { peaks: new Float32Array(0), duration: safeDuration, status: 'idle', progress: 0 };
  }

  let worker: Worker | null = null;
  const terminateWorker = () => {
    if (worker) {
      worker.terminate();
      worker = null;
    }
  };

  signal.addEventListener('abort', terminateWorker, { once: true });

  try {
    worker = new Worker(new URL('../workers/waveformWorker.ts', import.meta.url), {
      type: 'module',
    });

    const isCompact = file.size <= DIRECT_DECODE_THRESHOLD_BYTES && safeDuration <= 600;

    if (isCompact) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          let buf: ArrayBuffer | null = await file.arrayBuffer();
          if (signal.aborted) {
            buf = null;
            return { peaks: new Float32Array(0), duration: safeDuration, status: 'idle', progress: 0 };
          }
          const ctx = new AudioCtx();
          let audioBuffer: AudioBuffer;
          try {
            audioBuffer = await ctx.decodeAudioData(buf);
          } finally {
            buf = null;
            await ctx.close().catch(() => {});
          }

          if (signal.aborted) {
            return { peaks: new Float32Array(0), duration: safeDuration, status: 'idle', progress: 0 };
          }

          // Mix down to single mono Float32Array copy for transfer to worker
          const len = audioBuffer.length;
          const channels = audioBuffer.numberOfChannels;
          const mono = new Float32Array(len);
          if (channels === 1) {
            mono.set(audioBuffer.getChannelData(0));
          } else {
            const c0 = audioBuffer.getChannelData(0);
            const c1 = audioBuffer.getChannelData(1);
            for (let i = 0; i < len; i++) {
              mono[i] = (c0[i] + c1[i]) * 0.5;
            }
          }

          const peaks = await runWorkerFullPeaks(worker, mono, binCount, signal);
          const ready: WaveformData = {
            peaks,
            duration: audioBuffer.duration || safeDuration,
            status: 'ready',
            progress: 100,
          };
          onUpdate(ready);
          return ready;
        }
      } catch {
        // Fall through cleanly to streaming chunked waveform extraction
      }
    }

    // Large/long video streaming fallback: compute waveform progressively in chunks without full RAM load
    const combinedPeaks = new Float32Array(binCount);
    await streamAudioChunks16kMono({
      file,
      knownDuration: safeDuration,
      chunkSeconds: 28,
      signal,
      onChunk: async (chunk) => {
        if (!worker || signal.aborted) return;
        const startRatio = Math.max(0, Math.min(1, chunk.offsetSeconds / safeDuration));
        const endRatio = Math.max(
          startRatio,
          Math.min(1, (chunk.offsetSeconds + chunk.chunkDuration) / safeDuration)
        );
        const startBin = Math.floor(startRatio * binCount);
        const endBin = Math.min(binCount, Math.max(startBin + 1, Math.ceil(endRatio * binCount)));

        const chunkPeaks = await runWorkerChunkPeaks(
          worker,
          chunk.samples,
          startBin,
          endBin,
          signal
        );

        for (let i = 0; i < chunkPeaks.length && startBin + i < binCount; i++) {
          combinedPeaks[startBin + i] = chunkPeaks[i];
        }

        const pct = Math.min(99, Math.round(((chunk.chunkIndex + 1) / chunk.totalChunks) * 100));
        onUpdate({
          peaks: combinedPeaks.slice(),
          duration: safeDuration,
          status: 'generating',
          progress: pct,
        });
      },
    });

    if (signal.aborted) {
      return { peaks: new Float32Array(0), duration: safeDuration, status: 'idle', progress: 0 };
    }

    const ready: WaveformData = {
      peaks: combinedPeaks,
      duration: safeDuration,
      status: 'ready',
      progress: 100,
    };
    onUpdate(ready);
    return ready;
  } catch {
    if (signal.aborted) {
      return { peaks: new Float32Array(0), duration: safeDuration, status: 'idle', progress: 0 };
    }
    const unavailable: WaveformData = {
      peaks: new Float32Array(0),
      duration: safeDuration,
      status: 'unavailable',
      progress: 0,
    };
    onUpdate(unavailable);
    return unavailable;
  } finally {
    signal.removeEventListener('abort', terminateWorker);
    terminateWorker();
  }
}

function runWorkerFullPeaks(
  worker: Worker,
  samples: Float32Array,
  binCount: number,
  signal: AbortSignal
): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const requestId = Math.floor(Math.random() * 1e9);
    const cleanup = () => {
      worker.removeEventListener('message', onMsg);
      worker.removeEventListener('error', onErr);
      signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new Error('ABORTED'));
    };
    const onErr = () => {
      cleanup();
      reject(new Error('WAVEFORM_WORKER_ERROR'));
    };
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'peaks-result' && ev.data.requestId === requestId) {
        cleanup();
        resolve(ev.data.peaks as Float32Array);
      }
    };
    signal.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener('message', onMsg);
    worker.addEventListener('error', onErr);
    worker.postMessage(
      { type: 'compute-peaks', requestId, samples, binCount },
      [samples.buffer]
    );
  });
}

function runWorkerChunkPeaks(
  worker: Worker,
  samples: Float32Array,
  startBin: number,
  endBin: number,
  signal: AbortSignal
): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const requestId = Math.floor(Math.random() * 1e9);
    const cleanup = () => {
      worker.removeEventListener('message', onMsg);
      worker.removeEventListener('error', onErr);
      signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(new Error('ABORTED'));
    };
    const onErr = () => {
      cleanup();
      reject(new Error('WAVEFORM_WORKER_ERROR'));
    };
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'chunk-peaks-result' && ev.data.requestId === requestId) {
        cleanup();
        resolve(ev.data.peaks as Float32Array);
      }
    };
    signal.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener('message', onMsg);
    worker.addEventListener('error', onErr);
    worker.postMessage(
      { type: 'compute-chunk-peaks', requestId, samples, startBin, endBin },
      [samples.buffer]
    );
  });
}
