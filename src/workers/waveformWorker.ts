interface ComputePeaksRequest {
  type: 'compute-peaks';
  requestId: number;
  samples: Float32Array;
  binCount: number;
}

interface ComputeChunkPeaksRequest {
  type: 'compute-chunk-peaks';
  requestId: number;
  samples: Float32Array;
  startBin: number;
  endBin: number;
}

type WaveformWorkerRequest = ComputePeaksRequest | ComputeChunkPeaksRequest;

function computePeakBins(samples: Float32Array, binCount: number): Float32Array {
  const safeBins = Math.max(1, Math.floor(binCount));
  const peaks = new Float32Array(safeBins);
  if (samples.length === 0) return peaks;

  const samplesPerBin = samples.length / safeBins;
  let globalMax = 0.0001;

  for (let b = 0; b < safeBins; b++) {
    const start = Math.floor(b * samplesPerBin);
    const end = Math.min(samples.length, Math.max(start + 1, Math.floor((b + 1) * samplesPerBin)));
    const step = end - start > 128 ? Math.floor((end - start) / 64) : 1;

    let maxAbs = 0;
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i += step) {
      const v = Math.abs(samples[i]);
      if (v > maxAbs) maxAbs = v;
      sumSq += v * v;
      count++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    // Blend RMS + peak so speech syllables stand out clearly without harsh clipping
    const combined = maxAbs * 0.65 + rms * 0.55;
    peaks[b] = combined;
    if (combined > globalMax) globalMax = combined;
  }

  // Normalize to [0, 1] with gentle perceptual compression
  const invMax = 1 / Math.max(0.02, globalMax);
  for (let b = 0; b < safeBins; b++) {
    const norm = Math.min(1, peaks[b] * invMax);
    peaks[b] = Math.pow(norm, 0.85);
  }

  return peaks;
}

self.addEventListener('message', (event: MessageEvent<WaveformWorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'compute-peaks') {
    const peaks = computePeakBins(msg.samples, msg.binCount);
    self.postMessage(
      {
        type: 'peaks-result',
        requestId: msg.requestId,
        peaks,
      },
      { transfer: [peaks.buffer] }
    );
    return;
  }

  if (msg.type === 'compute-chunk-peaks') {
    const binSpan = Math.max(1, msg.endBin - msg.startBin);
    const peaks = computePeakBins(msg.samples, binSpan);
    self.postMessage(
      {
        type: 'chunk-peaks-result',
        requestId: msg.requestId,
        startBin: msg.startBin,
        peaks,
      },
      { transfer: [peaks.buffer] }
    );
  }
});
