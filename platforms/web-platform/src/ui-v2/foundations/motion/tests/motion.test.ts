import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DURATIONS, EASINGS, exitOf, renderMotionCss } from '../index.ts';

/*
 * The TypeScript is the source and `motion.css` is made from it. The
 * durations keep the rules they were chosen by: product UI stays within
 * 100 to 300ms, a page within 400ms, and an exit is quicker than its
 * entrance.
 */

const onDisk = () =>
  readFileSync(new URL('../motion.css', import.meta.url), 'utf8');

describe('motion', () => {
  it('motion.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderMotionCss());
  });

  it('keeps every curve a valid timing function', () => {
    for (const { curve } of EASINGS) {
      expect(curve[0]).toBeGreaterThanOrEqual(0);
      expect(curve[0]).toBeLessThanOrEqual(1);
      expect(curve[2]).toBeGreaterThanOrEqual(0);
      expect(curve[2]).toBeLessThanOrEqual(1);
    }
  });

  it('rises in duration, within 100 to 300ms but for a page', () => {
    const steps = DURATIONS.map((duration) => duration.ms);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    for (const ms of steps.slice(0, -1)) {
      expect(ms).toBeGreaterThanOrEqual(100);
      expect(ms).toBeLessThanOrEqual(300);
    }
    expect(steps.at(-1)).toBeLessThanOrEqual(400);
  });

  it('exits on the step below, 20 to 30% quicker', () => {
    expect(exitOf(150)).toBe(150);
    for (const { ms } of DURATIONS.slice(1)) {
      const saved = Math.round((1 - exitOf(ms) / ms) * 100);
      expect(saved).toBeGreaterThanOrEqual(20);
      expect(saved).toBeLessThanOrEqual(30);
    }
  });
});
