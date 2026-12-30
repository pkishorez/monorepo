import type { HapticName } from '@kestack/web-platform/ui/foundations';

export interface Tap {
  readonly at: number;
  readonly strength: number;
  readonly crispness: number;
}

export type Haptic = ReadonlyArray<Tap>;

export type NamedHaptics = Readonly<Record<HapticName, Haptic>>;

const tap = (at: number, strength: number, crispness: number): Tap => ({
  at,
  strength,
  crispness,
});

export const HAPTICS: NamedHaptics = {
  light: [tap(0, 0.25, 0.7)],
  firm: [tap(0, 0.4, 0.7)],
  success: [tap(0, 0.25, 0.7), tap(90, 0.5, 0.7)],
  warning: [tap(0, 0.4, 0.4), tap(160, 0.4, 0.4)],
  error: [tap(0, 0.5, 0.2), tap(80, 0.5, 0.2), tap(160, 0.5, 0.2)],
};

export const WEAKEST = 0.25;

const between = (least: number, value: number, most: number) =>
  Math.min(most, Math.max(least, value));

export const withinReach = (haptic: Haptic): Haptic =>
  haptic.map(({ at, strength, crispness }) => ({
    at,
    strength: between(WEAKEST, strength, 1),
    crispness: between(0, crispness, 1),
  }));

const buzzMs = ({ strength }: Tap) => Math.round(4 + strength * 40);

export const buzzesFor = (haptic: Haptic): number[] =>
  haptic.flatMap((each, index) => {
    const before = haptic[index - 1];
    return before === undefined
      ? [buzzMs(each)]
      : [Math.max(0, each.at - before.at - buzzMs(before)), buzzMs(each)];
  });
