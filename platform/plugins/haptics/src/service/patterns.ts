import type { ImpactStyle } from '../contract/index.ts';

export const PATTERNS = [
  'light',
  'medium',
  'heavy',
  'success',
  'error',
] as const;

export type Pattern = (typeof PATTERNS)[number];

export const GAP_MS = 70;

export const PULSE_MS: Record<ImpactStyle, number> = {
  LIGHT: 10,
  MEDIUM: 20,
  HEAVY: 40,
};

export const TABLE: Record<Pattern, ReadonlyArray<ImpactStyle>> = {
  light: ['LIGHT'],
  medium: ['MEDIUM'],
  heavy: ['HEAVY'],
  success: ['LIGHT', 'MEDIUM'],
  error: ['HEAVY', 'HEAVY', 'HEAVY'],
};

export const buzzesOf = (pulses: ReadonlyArray<ImpactStyle>): number[] =>
  pulses.flatMap((pulse, index) =>
    index === 0
      ? [PULSE_MS[pulse]]
      : [GAP_MS - PULSE_MS[pulses[index - 1]!], PULSE_MS[pulse]],
  );
