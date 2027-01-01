import { expect, it } from 'vitest';
import { heardAt } from '../dots.ts';

const steady = (peak: number) => ({
  from: 0,
  peaks: Array.from({ length: 40 }, () => peak),
});

it('fills the field for a quiet voice as for a loud one, and stays flat for hiss', () => {
  expect(heardAt(steady(0.08), 1000, 0.08)).toBeCloseTo(1);
  expect(heardAt(steady(0.8), 1000, 0.8)).toBeCloseTo(1);
  expect(heardAt(steady(0.008), 1000, 0.008)).toBe(0);
});
