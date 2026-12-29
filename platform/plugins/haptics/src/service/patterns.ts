import type { Tap } from '../contract/index.ts';

export const PATTERNS = [
  'soft',
  'tick',
  'light',
  'medium',
  'heavy',
  'success',
  'attention',
  'error',
] as const;

export type Pattern = (typeof PATTERNS)[number];

const tap = (at: number, intensity: number, sharpness: number): Tap => ({
  at,
  intensity,
  sharpness,
});

export const TABLE: Record<Pattern, ReadonlyArray<Tap>> = {
  soft: [tap(0, 0.3, 0.1)],
  tick: [tap(0, 0.35, 0.9)],
  light: [tap(0, 0.45, 0.7)],
  medium: [tap(0, 0.7, 0.6)],
  heavy: [tap(0, 1, 0.5)],
  success: [tap(0, 0.55, 0.85), tap(60, 1, 0.85)],
  attention: [tap(0, 0.7, 0.6), tap(120, 0.7, 0.6)],
  error: [tap(0, 1, 0.3), tap(55, 0.75, 0.3), tap(110, 1, 0.3)],
};

const pulseOf = ({ intensity }: Tap) => Math.round(8 + intensity * 22);

export const buzzesOf = (taps: ReadonlyArray<Tap>): number[] =>
  taps.flatMap((each, index) => {
    const before = taps[index - 1];
    return before === undefined
      ? [pulseOf(each)]
      : [Math.max(0, each.at - before.at - pulseOf(before)), pulseOf(each)];
  });
