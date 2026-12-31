import { expect, it } from 'vitest';
import { waveOf } from '../real/sound.js';

const HEADER = 44;
const RATE = 48_000;

it('is as long as the video, with each sound where it was heard and silence between', () => {
  const wave = waveOf(
    [
      { sound: 'down', tune: 1, at: 0.5 },
      { sound: 'up', tune: 1, at: 1.98 },
    ],
    2,
  );
  expect(wave.length).toBe(HEADER + 2 * RATE * 2);
  const loudest = (from: number, to: number) => {
    let most = 0;
    for (let at = Math.round(from * RATE); at < to * RATE; at++)
      most = Math.max(most, Math.abs(wave.readInt16LE(HEADER + at * 2)));
    return most / 32_767;
  };
  expect(loudest(0, 0.499)).toBe(0);
  expect(loudest(0.5, 0.55)).toBeCloseTo(0.079, 1);
  expect(loudest(0.5, 0.55)).toBeGreaterThan(0.06);
  expect(loudest(0.55, 1.979)).toBe(0);
  expect(loudest(1.98, 2)).toBeGreaterThan(0.02);
});
