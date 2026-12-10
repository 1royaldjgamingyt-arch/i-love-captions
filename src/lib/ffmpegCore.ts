/**
 * Shared FFmpeg.wasm core/wasm Blob URL cache.
 *
 * Prevents leaking ~31 MB of Blob memory and re-downloading the FFmpeg WebAssembly
 * binary on every local video export or chunked audio extraction run.
 */

const FFMPEG_CORE_BASE_URL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';

export interface FFmpegCoreUrls {
  coreURL: string;
  wasmURL: string;
}

let cachedCoreUrls: FFmpegCoreUrls | null = null;
let inFlightPromise: Promise<FFmpegCoreUrls> | null = null;

/**
 * Loads and caches the FFmpeg.wasm core JS and WASM Blob URLs once per browser session.
 * Deduplicates concurrent callers and revokes partial Blob URLs if loading fails.
 */
export async function getFFmpegCoreUrls(): Promise<FFmpegCoreUrls> {
  if (cachedCoreUrls) {
    return cachedCoreUrls;
  }
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    const { toBlobURL } = await import('@ffmpeg/util');
    let coreURL: string | null = null;
    let wasmURL: string | null = null;
    try {
      coreURL = await toBlobURL(`${FFMPEG_CORE_BASE_URL}/ffmpeg-core.js`, 'text/javascript');
      wasmURL = await toBlobURL(`${FFMPEG_CORE_BASE_URL}/ffmpeg-core.wasm`, 'application/wasm');
      cachedCoreUrls = { coreURL, wasmURL };
      return cachedCoreUrls;
    } catch (err) {
      if (coreURL) {
        try {
          URL.revokeObjectURL(coreURL);
        } catch {
          // ignore
        }
      }
      if (wasmURL) {
        try {
          URL.revokeObjectURL(wasmURL);
        } catch {
          // ignore
        }
      }
      throw err;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

/**
 * Optional helper to release cached FFmpeg Blob URLs if needed.
 */
export function releaseFFmpegCoreUrls(): void {
  if (!cachedCoreUrls) return;
  try {
    URL.revokeObjectURL(cachedCoreUrls.coreURL);
  } catch {
    // ignore
  }
  try {
    URL.revokeObjectURL(cachedCoreUrls.wasmURL);
  } catch {
    // ignore
  }
  cachedCoreUrls = null;
}
