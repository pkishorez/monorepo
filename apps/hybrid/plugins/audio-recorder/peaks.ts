export const PEAK_MS = 50;
export const PEAK = PEAK_MS * 16;
const MOST = 2400;

const WAVE = 2000 / PEAK_MS;

export interface Wave {
  readonly from: number;
  readonly peaks: readonly number[];
}

export function heard() {
  let peaks: number[] = [];
  let from = 0;
  let peak = 0;
  let filled = 0;
  return {
    add(samples: Int16Array) {
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample));
        if (++filled < PEAK) continue;
        peaks.push(peak / 32768);
        peak = 0;
        filled = 0;
      }
      if (peaks.length <= WAVE) return;
      from += peaks.length - WAVE;
      peaks = peaks.slice(-WAVE);
    },
    wave: (): Wave => ({ from, peaks: [...peaks] }),
  };
}

export const peakSize = (frames: number) =>
  Math.min(PEAK * 300, Math.max(PEAK, Math.ceil(frames / MOST)));

export function loudest(samples: Int16Array, size: number) {
  const peaks: number[] = [];
  for (let start = 0; start < samples.length; start += size) {
    let peak = 0;
    const end = Math.min(samples.length, start + size);
    for (let i = start; i < end; i++)
      peak = Math.max(peak, Math.abs(samples[i]!));
    peaks.push(peak / 32768);
  }
  return peaks;
}
