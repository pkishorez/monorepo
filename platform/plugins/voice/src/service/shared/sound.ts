export const RATE = 16000;
export const PEAK_MS = 50;
const PEAK = (PEAK_MS * RATE) / 1000;
const MOST = 2400;
const KEPT = 2000 / PEAK_MS;
const LOUDEST = 32768;

export const msOf = (frames: number) => (frames * 1000) / RATE;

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
        peaks.push(peak / LOUDEST);
        peak = 0;
        filled = 0;
      }
      if (peaks.length <= KEPT) return;
      from += peaks.length - KEPT;
      peaks = peaks.slice(-KEPT);
    },
    wave: () => ({ from, peaks: [...peaks] }),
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
    peaks.push(peak / LOUDEST);
  }
  return peaks;
}
