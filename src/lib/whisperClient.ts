import {
  CaptionSegment,
  TranscriptionProgress,
  WhisperModelId,
} from '../types/caption';
import {
  AUDIO_CHUNK_SECONDS,
  formatDuration,
  streamAudioChunks16kMono,
} from './audioExtractor';
import { generateId } from './subtitles';

interface WorkerSegmentPayload {
  start: number;
  end: number;
  text: string;
  hasWordTimestamps?: boolean;
  words: Array<{ text: string; start: number; end: number }>;
}

export interface TranscriptionResumeState {
  startChunkIndex: number;
  resumeFromSeconds: number;
  existingSegments: CaptionSegment[];
  detectedLanguage?: string;
  detectedLanguageConfidence?: number;
  modelId: WhisperModelId;
  language: string;
  fileSignature: string;
}

function hydrateSegments(raw: WorkerSegmentPayload[]): CaptionSegment[] {
  return raw.map((seg) => ({
    id: generateId('seg'),
    start: seg.start,
    end: seg.end,
    text: seg.text,
    hasWordTimestamps: Boolean(seg.hasWordTimestamps),
    words: seg.words.map((w) => ({
      id: generateId('w'),
      text: w.text,
      start: w.start,
      end: w.end,
    })),
  }));
}

/**
 * Unicode-safe normalization for chunk-boundary deduplication.
 * Preserves all non-Latin scripts (Hindi, Telugu, Arabic, Japanese, Korean, etc.)
 * so non-English subtitles are never collapsed to empty strings.
 */
function normalizeForDedup(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Merges newly transcribed chunk segments into the existing timeline while guaranteeing:
 * - Strictly monotonic, non-overlapping timestamps
 * - Deduplication of identical or echoed phrases across 28-second chunk boundaries (Unicode-safe)
 * - Preservation of honest `hasWordTimestamps` flags (never fabricating word timestamps)
 */
export function mergeChunkSegments(
  existing: CaptionSegment[],
  incoming: CaptionSegment[]
): CaptionSegment[] {
  if (incoming.length === 0) return existing;
  const merged = [...existing];

  for (const next of incoming) {
    const cleanNextText = next.text.trim();
    if (!cleanNextText) continue;

    const prev = merged[merged.length - 1];
    if (prev) {
      const prevNorm = normalizeForDedup(prev.text);
      const nextNorm = normalizeForDedup(cleanNextText);
      const sameNorm =
        prevNorm.length > 0 &&
        prevNorm === nextNorm &&
        next.start <= prev.end + 1.2;

      if (sameNorm) {
        // Skip duplicate boundary echo
        continue;
      }

      // Prevent timestamp overlap across chunk seams
      if (next.start < prev.end) {
        const clampedStart = Number(prev.end.toFixed(3));
        const clampedEnd = Number(Math.max(clampedStart + 0.12, next.end).toFixed(3));
        const adjustedWords = next.hasWordTimestamps
          ? next.words.map((w) => {
              const wStart = Math.max(clampedStart, w.start);
              const wEnd = Math.max(wStart + 0.05, Math.min(clampedEnd, w.end));
              return { ...w, start: Number(wStart.toFixed(3)), end: Number(wEnd.toFixed(3)) };
            })
          : next.words.map((w) => ({
              ...w,
              start: clampedStart,
              end: clampedEnd,
            }));

        merged.push({
          ...next,
          start: clampedStart,
          end: clampedEnd,
          words: adjustedWords,
        });
        continue;
      }
    }

    merged.push(next);
  }

  return merged;
}

export class LocalWhisperEngine {
  private worker: Worker | null = null;
  private abortController: AbortController | null = null;
  private requestCounter = 0;
  private pauseRequested = false;
  private pauseResolvers: Array<() => void> = [];
  private modelLoadedInWorker = false;

  public isModelLoaded(): boolean {
    return this.modelLoadedInWorker && this.worker !== null;
  }

  /**
   * Requests a clean pause between audio chunks WITHOUT terminating the Web Worker
   * or unloading the Whisper WebAssembly model — enabling instant resume!
   */
  public pause(): void {
    this.pauseRequested = true;
  }

  /**
   * Resumes a paused transcription run immediately if waiting in-flight.
   */
  public resume(): void {
    if (!this.pauseRequested) return;
    this.pauseRequested = false;
    const pending = this.pauseResolvers.splice(0);
    pending.forEach((resolve) => resolve());
  }

  /**
   * Immediately cancels in-flight transcription and terminates the Web Worker.
   */
  public cancel(): void {
    this.pauseRequested = false;
    const pending = this.pauseResolvers.splice(0);
    pending.forEach((resolve) => resolve());
    this.abortController?.abort();
    this.abortController = null;
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.modelLoadedInWorker = false;
  }

  /**
   * Releases the cached Whisper WebAssembly pipeline and terminates the worker to reclaim RAM.
   */
  public async releaseModelMemory(): Promise<void> {
    this.pauseRequested = false;
    const pending = this.pauseResolvers.splice(0);
    pending.forEach((resolve) => resolve());
    this.abortController?.abort();
    this.abortController = null;

    if (this.worker) {
      const worker = this.worker;
      this.worker = null;
      this.modelLoadedInWorker = false;
      try {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(() => resolve(), 600);
          const onMsg = (ev: MessageEvent) => {
            if (ev.data?.type === 'model-released') {
              window.clearTimeout(timer);
              worker.removeEventListener('message', onMsg);
              resolve();
            }
          };
          worker.addEventListener('message', onMsg);
          worker.postMessage({ type: 'release-model' });
        });
      } catch {
        // Ignore cleanup errors
      }
      worker.terminate();
    } else {
      this.modelLoadedInWorker = false;
    }
  }

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../workers/whisperWorker.ts', import.meta.url),
        { type: 'module' }
      );
    }
    return this.worker;
  }

  private waitIfPaused(
    signal: AbortSignal,
    onPaused: () => void,
    onResumed: () => void
  ): Promise<void> {
    if (!this.pauseRequested) return Promise.resolve();
    onPaused();
    return new Promise<void>((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error('TRANSCRIPTION_CANCELLED'));
        return;
      }

      const onAbort = () => {
        reject(new Error('TRANSCRIPTION_CANCELLED'));
      };

      const onWake = () => {
        signal.removeEventListener('abort', onAbort);
        if (signal.aborted) {
          reject(new Error('TRANSCRIPTION_CANCELLED'));
          return;
        }
        onResumed();
        resolve();
      };

      signal.addEventListener('abort', onAbort, { once: true });
      this.pauseResolvers.push(onWake);
    });
  }

  private initializeModelInWorker(
    worker: Worker,
    modelId: WhisperModelId,
    signal: AbortSignal,
    onProgress: (progress: TranscriptionProgress) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error('TRANSCRIPTION_CANCELLED'));
        return;
      }

      const cleanup = () => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
        signal.removeEventListener('abort', onAbort);
      };

      const onAbort = () => {
        cleanup();
        reject(new Error('TRANSCRIPTION_CANCELLED'));
      };

      const onErr = (err: ErrorEvent) => {
        cleanup();
        reject(
          new Error(
            err.message ||
              'Failed to initialize the local WebAssembly speech worker. You can still import an SRT/VTT file or add captions manually.'
          )
        );
      };

      const onMsg = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg) return;

        if (msg.type === 'model-progress') {
          onProgress({
            status: 'loading-model',
            progress: Math.min(25, Math.max(5, Math.round(5 + (msg.percent || 0) * 0.2))),
            message: `Downloading ${msg.file} (${msg.loadedMB} MB / ${msg.totalMB} MB)...`,
            fileProgress: {
              file: msg.file,
              loadedMB: msg.loadedMB,
              totalMB: msg.totalMB,
              percent: msg.percent,
            },
          });
        } else if (msg.type === 'status') {
          onProgress({
            status: 'loading-model',
            progress: 12,
            message: msg.message || 'Preparing local Whisper speech model...',
          });
        } else if (msg.type === 'model-initialized') {
          this.modelLoadedInWorker = true;
          cleanup();
          resolve();
        } else if (msg.type === 'error') {
          cleanup();
          reject(
            new Error(
              msg.message ||
                'Unable to load Whisper model weights in this browser. Check your network connection or import an SRT/VTT file.'
            )
          );
        }
      };

      signal.addEventListener('abort', onAbort, { once: true });
      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      worker.postMessage({ type: 'init-model', modelId });
    });
  }

  private transcribeSingleChunkInWorker(
    worker: Worker,
    payload: {
      samples: Float32Array;
      offsetSeconds: number;
      chunkDuration: number;
      totalDuration: number;
      modelId: WhisperModelId;
      language: string;
    },
    signal: AbortSignal
  ): Promise<{
    segments: CaptionSegment[];
    detectedLanguage?: string;
    detectedLanguageConfidence?: number;
    hasWordTimestamps: boolean;
  }> {
    const requestId = ++this.requestCounter;
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error('TRANSCRIPTION_CANCELLED'));
        return;
      }

      const cleanup = () => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
        signal.removeEventListener('abort', onAbort);
      };

      const onAbort = () => {
        cleanup();
        reject(new Error('TRANSCRIPTION_CANCELLED'));
      };

      const onErr = (err: ErrorEvent) => {
        cleanup();
        reject(
          new Error(
            err.message ||
              'Local Whisper speech worker ran out of memory or encountered a browser error.'
          )
        );
      };

      const onMsg = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg || msg.requestId !== requestId) return;

        if (msg.type === 'chunk-result') {
          cleanup();
          resolve({
            segments: hydrateSegments(msg.segments || []),
            detectedLanguage: msg.detectedLanguage,
            detectedLanguageConfidence: msg.detectedLanguageConfidence,
            hasWordTimestamps: Boolean(msg.hasWordTimestamps),
          });
        } else if (msg.type === 'chunk-error') {
          cleanup();
          reject(new Error(msg.message || 'Speech recognition failed on this audio segment.'));
        }
      };

      signal.addEventListener('abort', onAbort, { once: true });
      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);

      // Transfer Float32Array backing buffer zero-copy so chunk RAM is released on main thread immediately
      worker.postMessage(
        {
          type: 'transcribe-chunk',
          requestId,
          audio: payload.samples,
          offsetSeconds: payload.offsetSeconds,
          chunkDuration: payload.chunkDuration,
          totalDuration: payload.totalDuration,
          modelId: payload.modelId,
          language: payload.language,
        },
        [payload.samples.buffer]
      );
    });
  }

  public async transcribeVideo(
    file: File,
    knownDuration: number,
    modelId: WhisperModelId,
    language: string,
    onProgress: (progress: TranscriptionProgress) => void,
    onPartialSegments?: (
      segments: CaptionSegment[],
      nextChunkIndex: number,
      processedSeconds: number,
      meta: { detectedLanguage?: string; detectedLanguageConfidence?: number }
    ) => void,
    resumeState?: {
      startChunkIndex: number;
      existingSegments: CaptionSegment[];
      detectedLanguage?: string;
      detectedLanguageConfidence?: number;
    }
  ): Promise<{
    segments: CaptionSegment[];
    detectedLanguage?: string;
    detectedLanguageConfidence?: number;
    hasWordTimestamps: boolean;
  }> {
    this.abortController?.abort();
    this.pauseRequested = false;
    const pending = this.pauseResolvers.splice(0);
    pending.forEach((resolve) => resolve());

    const controller = new AbortController();
    this.abortController = controller;
    const signal = controller.signal;

    const startChunkIndex = resumeState?.startChunkIndex ?? 0;
    let combinedSegments: CaptionSegment[] = resumeState?.existingSegments
      ? [...resumeState.existingSegments]
      : [];

    const isEnglishOnly = modelId.endsWith('.en');
    let detectedLanguage: string | undefined = isEnglishOnly
      ? 'en'
      : resumeState?.detectedLanguage ?? (language !== 'auto' ? language : undefined);
    let detectedLanguageConfidence: number | undefined = resumeState?.detectedLanguageConfidence;
    let anyWordTimestamps = combinedSegments.some((s) => s.hasWordTimestamps);
    let activeMode: 'direct' | 'workerfs-chunked' | 'stream-capture' = 'direct';

    // Step 1: Load / warm up the cached local Whisper WebAssembly model only when needed
    onProgress({
      status: 'loading-model',
      progress: 5,
      message:
        startChunkIndex > 0
          ? `Resuming local Whisper model (${modelId}) from ${formatDuration(startChunkIndex * AUDIO_CHUNK_SECONDS)}...`
          : `Loading local Whisper model (${modelId})...`,
      detectedLanguage,
      detectedLanguageConfidence,
      modelLoaded: this.modelLoadedInWorker,
    });

    const worker = this.ensureWorker();
    await this.initializeModelInWorker(worker, modelId, signal, onProgress);

    if (signal.aborted) {
      throw new Error('TRANSCRIPTION_CANCELLED');
    }

    // Step 2: Stream audio in 28-second chunks (never loads multi-GB files into RAM!)
    onProgress({
      status: 'extracting-audio',
      progress: 26,
      message: 'Preparing memory-efficient chunked audio stream...',
      detectedLanguage,
      detectedLanguageConfidence,
      modelLoaded: true,
    });

    await streamAudioChunks16kMono({
      file,
      knownDuration,
      startChunkIndex,
      chunkSeconds: AUDIO_CHUNK_SECONDS,
      signal,
      onStatus: (message, mode) => {
        activeMode = mode;
        onProgress({
          status: 'extracting-audio',
          progress: Math.max(
            26,
            Math.min(
              95,
              26 +
                Math.round(
                  ((startChunkIndex * AUDIO_CHUNK_SECONDS) / Math.max(1, knownDuration)) * 70
                )
            )
          ),
          message,
          processingMode: mode,
          detectedLanguage,
          detectedLanguageConfidence,
          modelLoaded: true,
        });
      },
      onChunk: async (chunk) => {
        activeMode = chunk.mode;

        // Honor clean pause before starting next chunk (keeps model warm in memory!)
        await this.waitIfPaused(
          signal,
          () => {
            const pctPaused = Math.min(
              99,
              Math.max(1, Math.round((chunk.chunkIndex / Math.max(1, chunk.totalChunks)) * 100))
            );
            onProgress({
              status: 'paused',
              progress: pctPaused,
              processingMode: chunk.mode,
              message: `Paused at ${formatDuration(chunk.offsetSeconds)} (${combinedSegments.length} segments saved). Click Resume to continue instantly.`,
              chunkInfo: {
                current: chunk.chunkIndex,
                total: chunk.totalChunks,
                processedSeconds: chunk.offsetSeconds,
                totalSeconds: chunk.totalDuration,
              },
              canResume: true,
              resumeFromChunk: chunk.chunkIndex,
              resumeFromSeconds: chunk.offsetSeconds,
              detectedLanguage,
              detectedLanguageConfidence,
              hasWordTimestamps: anyWordTimestamps,
              modelLoaded: true,
            });
          },
          () => {
            const pctResume = 26 + Math.round((chunk.chunkIndex / chunk.totalChunks) * 72);
            onProgress({
              status: 'transcribing',
              progress: Math.min(98, pctResume),
              processingMode: chunk.mode,
              message: `Resuming segment ${chunk.chunkIndex + 1} of ${chunk.totalChunks}...`,
              detectedLanguage,
              detectedLanguageConfidence,
              hasWordTimestamps: anyWordTimestamps,
              modelLoaded: true,
            });
          }
        );

        const pctStart = 26 + Math.round((chunk.chunkIndex / chunk.totalChunks) * 72);
        const langArg =
          !isEnglishOnly && language === 'auto' && detectedLanguage
            ? detectedLanguage
            : language;

        onProgress({
          status: 'transcribing',
          progress: Math.min(98, pctStart),
          processingMode: chunk.mode,
          message:
            !isEnglishOnly && language === 'auto' && !detectedLanguage
              ? `Detecting spoken language & transcribing segment ${chunk.chunkIndex + 1} of ${chunk.totalChunks}...`
              : `Transcribing segment ${chunk.chunkIndex + 1} of ${chunk.totalChunks} (${formatDuration(chunk.offsetSeconds)} – ${formatDuration(chunk.offsetSeconds + chunk.chunkDuration)})...`,
          chunkInfo: {
            current: chunk.chunkIndex + 1,
            total: chunk.totalChunks,
            processedSeconds: chunk.offsetSeconds,
            totalSeconds: chunk.totalDuration,
          },
          detectedLanguage,
          detectedLanguageConfidence,
          hasWordTimestamps: anyWordTimestamps,
          modelLoaded: true,
        });

        const res = await this.transcribeSingleChunkInWorker(
          worker,
          {
            samples: chunk.samples,
            offsetSeconds: chunk.offsetSeconds,
            chunkDuration: chunk.chunkDuration,
            totalDuration: chunk.totalDuration,
            modelId,
            language: langArg,
          },
          signal
        );

        if (res.detectedLanguage && !detectedLanguage) {
          detectedLanguage = res.detectedLanguage;
          detectedLanguageConfidence = res.detectedLanguageConfidence;
        }
        if (res.hasWordTimestamps) {
          anyWordTimestamps = true;
        }

        combinedSegments = mergeChunkSegments(combinedSegments, res.segments);
        const processedSeconds = Math.min(
          chunk.totalDuration,
          chunk.offsetSeconds + chunk.chunkDuration
        );
        const nextChunkIndex = chunk.chunkIndex + 1;

        onPartialSegments?.(combinedSegments, nextChunkIndex, processedSeconds, {
          detectedLanguage,
          detectedLanguageConfidence,
        });

        const pctAfter = 26 + Math.round((nextChunkIndex / chunk.totalChunks) * 72);
        onProgress({
          status: 'transcribing',
          progress: Math.min(99, pctAfter),
          processingMode: chunk.mode,
          message: `Completed segment ${nextChunkIndex} of ${chunk.totalChunks} (${formatDuration(processedSeconds)} / ${formatDuration(chunk.totalDuration)})`,
          chunkInfo: {
            current: nextChunkIndex,
            total: chunk.totalChunks,
            processedSeconds,
            totalSeconds: chunk.totalDuration,
          },
          detectedLanguage,
          detectedLanguageConfidence,
          hasWordTimestamps: anyWordTimestamps,
          modelLoaded: true,
        });

        // Also honor pause right after finishing a chunk if user clicked Pause during inference
        if (this.pauseRequested && nextChunkIndex < chunk.totalChunks) {
          await this.waitIfPaused(
            signal,
            () => {
              const pctPaused = Math.min(
                99,
                Math.max(1, Math.round((nextChunkIndex / Math.max(1, chunk.totalChunks)) * 100))
              );
              onProgress({
                status: 'paused',
                progress: pctPaused,
                processingMode: chunk.mode,
                message: `Paused at ${formatDuration(processedSeconds)} (${combinedSegments.length} segments saved). Click Resume to continue instantly.`,
                chunkInfo: {
                  current: nextChunkIndex,
                  total: chunk.totalChunks,
                  processedSeconds,
                  totalSeconds: chunk.totalDuration,
                },
                canResume: true,
                resumeFromChunk: nextChunkIndex,
                resumeFromSeconds: processedSeconds,
                detectedLanguage,
                detectedLanguageConfidence,
                hasWordTimestamps: anyWordTimestamps,
                modelLoaded: true,
              });
            },
            () => {
              onProgress({
                status: 'transcribing',
                progress: Math.min(99, pctAfter),
                processingMode: chunk.mode,
                message: `Resuming segment ${nextChunkIndex + 1} of ${chunk.totalChunks}...`,
                detectedLanguage,
                detectedLanguageConfidence,
                hasWordTimestamps: anyWordTimestamps,
                modelLoaded: true,
              });
            }
          );
        }
      },
    });

    if (signal.aborted) {
      throw new Error('TRANSCRIPTION_CANCELLED');
    }

    onProgress({
      status: 'completed',
      progress: 100,
      processingMode: activeMode,
      message:
        combinedSegments.length > 0
          ? anyWordTimestamps
            ? `Generated ${combinedSegments.length} word-synchronized caption segments locally.`
            : `Generated ${combinedSegments.length} timestamped caption segments locally.`
          : 'Transcription finished, but no spoken words were detected in the audio track.',
      detectedLanguage,
      detectedLanguageConfidence,
      hasWordTimestamps: anyWordTimestamps,
      modelLoaded: true,
      canResume: false,
    });

    return {
      segments: combinedSegments,
      detectedLanguage,
      detectedLanguageConfidence,
      hasWordTimestamps: anyWordTimestamps,
    };
  }

  public dispose(): void {
    this.cancel();
  }
}
