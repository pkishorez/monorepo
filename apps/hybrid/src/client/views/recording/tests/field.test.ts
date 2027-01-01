import { expect, it } from 'vitest';
import { heardAt, heights } from '../field.ts';

const steady = (peak: number) => ({
  from: 0,
  peaks: Array.from({ length: 40 }, () => peak),
});

it('fills the waveform for a quiet voice as for a loud one, and stays flat for hiss', () => {
  expect(heardAt(steady(0.08), 1000, 0.08)).toBeCloseTo(1);
  expect(heardAt(steady(0.8), 1000, 0.8)).toBeCloseTo(1);
  expect(heardAt(steady(0.008), 1000, 0.008)).toBe(0);
});

it('keeps one loud knock from flattening the rest of a saved recording', () => {
  const peaks = Array.from<unknown, number>({ length: 800 }, (_, i) =>
    i % 40 < 20 ? 0.2 : 0,
  );
  peaks[400] = 1;
  const bars = heights(peaks, 80);
  expect(bars).toHaveLength(80);
  expect(Math.max(...bars)).toBe(1);
  expect(bars[1]).toBeGreaterThan(0.6);
  expect(heights(Array<number>(80).fill(0.008), 40).every((h) => h === 0)).toBe(
    true,
  );
});
