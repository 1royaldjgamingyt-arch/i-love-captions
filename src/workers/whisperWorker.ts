import { env, pipeline, Tensor } from '@huggingface/transformers';

// Always fetch models from HuggingFace Hub in browser and cache locally; never query local server paths
env.allowLocalModels = false;
env.useBrowserCache = true;

interface InitModelRequest {
  type: 'init-model';
  modelId: string;
}

interface TranscribeChunkRequest {
  type: 'transcribe-chunk';
  requestId: number;
  audio: Float32Array;
  offsetSeconds: number;
  chunkDuration: number;
  totalDuration: number;
  modelId: string;
  language: string;
}

interface ReleaseModelRequest {
  type: 'release-model';
}

type WorkerRequest = InitModelRequest | TranscribeChunkRequest | ReleaseModelRequest;

interface RawChunk {
  text: string;
  timestamp: [number | null, number | null];
}

export interface RawWorkerSegment {
  start: number;
  end: number;
  text: string;
  hasWordTimestamps: boolean;
  words: Array<{ text: string; start: number; end: number }>;
}

// Keep cached ASR pipeline instance per worker lifecycle so repeated chunks/runs don't reload
let cachedModelId: string | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedPipeline: any = null;

async function releaseCachedPipeline(): Promise<void> {
  if (cachedPipeline) {
    try {
      await cachedPipeline.dispose?.();
    } catch {
      // Ignore disposal errors
    }
    cachedPipeline = null;
    cachedModelId = null;
  }
}

async function getAsrPipeline(modelId: string) {
  if (cachedPipeline && cachedModelId === modelId) {
    return cachedPipeline;
  }

  // Release any previously loaded model before loading a different model to avoid RAM bloat
  if (cachedPipeline && cachedModelId !== modelId) {
    await releaseCachedPipeline();
  }

  cachedPipeline = await pipeline('automatic-speech-recognition', modelId, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (info: {
      status?: string;
      file?: string;
      progress?: number;
      loaded?: number;
      total?: number;
    }) => {
      if (info.status === 'progress' || info.status === 'downloading') {
        const loadedMB = info.loaded ? Number((info.loaded / (1024 * 1024)).toFixed(1)) : 0;
        const totalMB = info.total ? Number((info.total / (1024 * 1024)).toFixed(1)) : 0;
        const percent = typeof info.progress === 'number' ? Math.round(info.progress) : 0;
        self.postMessage({
          type: 'model-progress',
          file: info.file ?? 'model',
          loadedMB,
          totalMB,
          percent,
        });
      } else if (info.status === 'initiate') {
        self.postMessage({
          type: 'status',
          message: `Preparing ${info.file ?? 'speech model'}...`,
        });
      } else if (info.status === 'ready') {
        self.postMessage({
          type: 'model-ready',
        });
      }
    },
  });

  cachedModelId = modelId;
  return cachedPipeline;
}

/**
 * Computes root-mean-square audio energy to skip pure silence chunks
 * (prevents Whisper hallucinations such as "Thank you." on silent segments).
 */
function computeRmsEnergy(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  // Stride by 4 for fast O(n/4) energy check on 16kHz PCM
  const step = samples.length > 4096 ? 4 : 1;
  let count = 0;
  for (let i = 0; i < samples.length; i += step) {
    const v = samples[i];
    sumSq += v * v;
    count++;
  }
  return Math.sqrt(sumSq / Math.max(1, count));
}

/**
 * Genuine single-step Whisper language identification using the model's native decoder logits
 * over `generation_config.lang_to_id` (99 languages including English, Hindi, Telugu, Arabic,
 * Japanese, Korean, Spanish, French, German, Portuguese, Italian, etc.).
 *
 * Without this pass, @huggingface/transformers v4 defaults unspecified `language` to 'en'.
 */
async function detectSpokenLanguage(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transcriber: any,
  audio: Float32Array
): Promise<{ code: string; confidence: number } | null> {
  const gc = transcriber?.model?.generation_config;
  const langToId: Record<string, number> | undefined = gc?.lang_to_id;
  const startTokenId: number | undefined = gc?.decoder_start_token_id;
  if (!langToId || typeof startTokenId !== 'number') {
    return null;
  }

  let inputFeatures: { dispose?: () => void } | null = null;
  let decoderInputIds: Tensor | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let forwardOutput: any = null;

  try {
    const processed = await transcriber.processor(audio);
    inputFeatures = processed.input_features;
    decoderInputIds = new Tensor(
      'int64',
      BigInt64Array.from([BigInt(startTokenId)]),
      [1, 1]
    );

    forwardOutput = await transcriber.model.forward({
      input_features: inputFeatures,
      decoder_input_ids: decoderInputIds,
    });

    const logits = forwardOutput?.logits?.data as Float32Array | undefined;
    if (!logits || logits.length === 0) return null;

    let bestCode = 'en';
    let bestLogit = -Infinity;
    const langLogits: Array<{ code: string; score: number }> = [];

    for (const [token, id] of Object.entries(langToId)) {
      const idx = Number(id);
      if (!Number.isFinite(idx) || idx < 0 || idx >= logits.length) continue;
      const score = Number(logits[idx]);
      const code = token.replace(/^<\||\|>$/g, '');
      langLogits.push({ code, score });
      if (score > bestLogit) {
        bestLogit = score;
        bestCode = code;
      }
    }

    if (!Number.isFinite(bestLogit)) return null;

    // Softmax confidence over Whisper's language tokens
    let expSum = 0;
    for (const entry of langLogits) {
      expSum += Math.exp(Math.max(-50, entry.score - bestLogit));
    }
    const confidence = Math.max(1, Math.min(100, Math.round((1 / Math.max(1, expSum)) * 100)));

    return { code: bestCode, confidence };
  } catch {
    return null;
  } finally {
    try {
      inputFeatures?.dispose?.();
      decoderInputIds?.dispose?.();
      forwardOutput?.logits?.dispose?.();
    } catch {
      // Ignore tensor disposal cleanup
    }
  }
}

/**
 * Groups genuine Whisper word-level chunks into natural readable caption lines.
 * STRICT RULE: Never invents word-level timestamps from sentence-level timestamps.
 * - Authentic word-timed chunks -> `hasWordTimestamps: true` with exact Whisper `[start, end]`.
 * - Multi-word sentence/phrase chunks -> `hasWordTimestamps: false` with honest segment `[start, end]`.
 */
function groupWhisperChunksIntoSegments(
  chunks: RawChunk[],
  offsetSeconds: number,
  chunkDuration: number,
  totalDuration: number,
  fromWordTimestampMode: boolean
): RawWorkerSegment[] {
  const segments: RawWorkerSegment[] = [];
  const chunkCeiling = Math.min(
    Math.max(offsetSeconds + chunkDuration, offsetSeconds + 0.1),
    Math.max(totalDuration, offsetSeconds + chunkDuration)
  );

  let currentWords: Array<{ text: string; start: number; end: number }> = [];
  let segStart = 0;

  const flush = () => {
    if (currentWords.length === 0) return;
    const text = currentWords
      .map((w) => w.text)
      .join(' ')
      .replace(/\s+([,.!?;:।])/g, '$1')
      .trim();
    if (text) {
      segments.push({
        start: Number(segStart.toFixed(3)),
        end: Number(currentWords[currentWords.length - 1].end.toFixed(3)),
        text,
        hasWordTimestamps: true,
        words: currentWords,
      });
    }
    currentWords = [];
  };

  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const clean = (c.text || '').trim();
    if (!clean) continue;

    // Clamp raw timestamps strictly to the current chunk window [0, chunkDuration]
    const rawStartValid = typeof c.timestamp?.[0] === 'number' && Number.isFinite(c.timestamp[0]);
    const rawEndValid = typeof c.timestamp?.[1] === 'number' && Number.isFinite(c.timestamp[1]);

    const clampedLocalStart = rawStartValid
      ? Math.max(0, Math.min(Math.max(0, chunkDuration - 0.05), c.timestamp[0] as number))
      : Math.min(Math.max(0, chunkDuration - 0.05), i * 0.25);

    const clampedLocalEnd = rawEndValid
      ? Math.max(clampedLocalStart + 0.06, Math.min(chunkDuration, c.timestamp[1] as number))
      : Math.min(chunkDuration, clampedLocalStart + 0.4);

    const absStart = Math.max(offsetSeconds, Math.min(chunkCeiling - 0.05, offsetSeconds + clampedLocalStart));
    const absEnd = Math.max(absStart + 0.06, Math.min(chunkCeiling, offsetSeconds + clampedLocalEnd));

    const tokens = clean.split(/\s+/).filter(Boolean);

    // If Whisper returned a multi-word sentence/phrase chunk (or sentence mode was used),
    // NEVER fabricate per-word timestamps via interpolation — preserve honest segment bounds!
    if (!fromWordTimestampMode || tokens.length > 1) {
      flush();
      const sStart = Number(absStart.toFixed(3));
      const sEnd = Number(absEnd.toFixed(3));
      const words = tokens.map((tok) => ({
        text: tok,
        start: sStart,
        end: sEnd,
      }));
      segments.push({
        start: sStart,
        end: sEnd,
        text: clean,
        hasWordTimestamps: false,
        words,
      });
      continue;
    }

    // Authentic single-word timestamp from Whisper cross-attention alignment
    if (currentWords.length === 0) {
      segStart = absStart;
    }

    const prevEnd = currentWords.length > 0 ? currentWords[currentWords.length - 1].end : absStart;
    const pauseGap = absStart - prevEnd;
    const currentDur = absEnd - segStart;

    if (
      currentWords.length > 0 &&
      (pauseGap > 0.7 || currentDur > 4.2 || currentWords.length >= 8)
    ) {
      flush();
      segStart = absStart;
    }

    // Ensure non-decreasing word timestamps within the segment
    const safeWordStart =
      currentWords.length > 0
        ? Math.max(currentWords[currentWords.length - 1].end, absStart)
        : absStart;
    const safeWordEnd = Math.max(safeWordStart + 0.05, absEnd);

    currentWords.push({
      text: clean,
      start: Number(safeWordStart.toFixed(3)),
      end: Number(Math.min(chunkCeiling, safeWordEnd).toFixed(3)),
    });

    if (/[.!?।！？]$/.test(clean) && currentWords.length >= 3) {
      flush();
    }
  }

  flush();
  return segments;
}

self.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'release-model') {
    await releaseCachedPipeline();
    self.postMessage({ type: 'model-released' });
    return;
  }

  if (data.type === 'init-model') {
    try {
      await getAsrPipeline(data.modelId);
      self.postMessage({ type: 'model-initialized', modelId: data.modelId });
    } catch (err) {
      self.postMessage({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to initialize the local Whisper WebAssembly model in this browser.',
      });
    }
    return;
  }

  if (data.type === 'transcribe-chunk') {
    const {
      requestId,
      audio,
      offsetSeconds,
      chunkDuration,
      totalDuration,
      modelId,
      language,
    } = data;

    try {
      const transcriber = await getAsrPipeline(modelId);
      const isEnglishOnly = modelId.endsWith('.en');

      // Skip silent chunks cleanly to avoid Whisper phantom hallucinations and save CPU
      const rms = computeRmsEnergy(audio);
      if (rms < 0.002) {
        self.postMessage({
          type: 'chunk-result',
          requestId,
          segments: [],
          detectedLanguage: isEnglishOnly ? 'en' : language !== 'auto' ? language : undefined,
          detectedLanguageConfidence: undefined,
          hasWordTimestamps: false,
        });
        return;
      }

      // Real spoken language identification when user selects Auto-Detect on a multilingual model
      let resolvedLanguage = isEnglishOnly ? 'en' : language;
      let detectedLanguageConfidence: number | undefined;

      if (!isEnglishOnly && (!language || language === 'auto')) {
        const detection = await detectSpokenLanguage(transcriber, audio);
        if (detection) {
          resolvedLanguage = detection.code;
          detectedLanguageConfidence = detection.confidence;
        } else {
          resolvedLanguage = 'en';
        }
      }

      const options: Record<string, unknown> = {
        return_timestamps: 'word',
        chunk_length_s: 30,
        stride_length_s: 4,
      };

      if (!isEnglishOnly) {
        options.task = 'transcribe';
        if (resolvedLanguage && resolvedLanguage !== 'auto') {
          options.language = resolvedLanguage;
        }
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let output: any;
      let usedWordTimestampMode = true;
      try {
        output = await transcriber(audio, options);
      } catch {
        // Graceful fallback to sentence-level timestamps if alignment heads fail on an edge clip
        usedWordTimestampMode = false;
        options.return_timestamps = true;
        output = await transcriber(audio, options);
      }

      const rawChunks: RawChunk[] = Array.isArray(output?.chunks) ? output.chunks : [];
      let chunkSegments = groupWhisperChunksIntoSegments(
        rawChunks,
        offsetSeconds,
        chunkDuration,
        totalDuration,
        usedWordTimestampMode
      );

      // Plain-text sentence fallback ONLY if Whisper returned text with no timestamp chunks.
      // Honest bounds only: never invent per-word timestamps!
      if (chunkSegments.length === 0 && typeof output?.text === 'string' && output.text.trim()) {
        const cleanText = output.text.trim();
        const sStart = Number(offsetSeconds.toFixed(3));
        const sEnd = Number(
          Math.min(
            Math.max(totalDuration, offsetSeconds + chunkDuration),
            offsetSeconds + chunkDuration
          ).toFixed(3)
        );
        const tokens: string[] = cleanText.split(/\s+/).filter(Boolean);
        chunkSegments = [
          {
            start: sStart,
            end: Math.max(sStart + 0.1, sEnd),
            text: cleanText,
            hasWordTimestamps: false,
            words: tokens.map((tok: string) => ({
              text: tok,
              start: sStart,
              end: Math.max(sStart + 0.1, sEnd),
            })),
          },
        ];
      }

      const anyWordTimestamps = chunkSegments.some((s) => s.hasWordTimestamps);

      self.postMessage({
        type: 'chunk-result',
        requestId,
        segments: chunkSegments,
        detectedLanguage: resolvedLanguage,
        detectedLanguageConfidence,
        hasWordTimestamps: anyWordTimestamps,
      });
    } catch (err) {
      self.postMessage({
        type: 'chunk-error',
        requestId,
        message:
          err instanceof Error
            ? err.message
            : 'Local Whisper speech recognition encountered a memory or inference error on this segment.',
      });
    }
  }
});
