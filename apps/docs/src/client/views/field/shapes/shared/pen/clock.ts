import { Kind, STORY } from './cloud.ts';
import type { Motion, V3 } from './cloud.ts';

export type Clock = { readonly time: number; readonly motion: number };

const fract = (x: number) => x - Math.floor(x);
const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

export const smooth = (a: number, b: number, x: number): number => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

export const loopOf = (clock: Clock, period: number = STORY): number =>
  0.7 + (fract(clock.time / period) - 0.7) * clock.motion;

export type Label = {
  readonly text: string;
  readonly at: V3 | ((clock: Clock) => V3);
  readonly kind?: 'name' | 'message' | 'note';
  readonly show?: (clock: Clock) => number;
  readonly lit?: (clock: Clock) => boolean;
};

export const TIMING = {
  handoff: 0.012,
  enter: 0.05,
  leave: 0.035,
  rise: 0.12,
  fall: 0.6,
  ripple: 0.9,
  overshoot: 1.4,
} as const;

export const outCubic = (x: number): number => 1 - (1 - x) ** 3;
export const outQuart = (x: number): number => 1 - (1 - x) ** 4;
export const inCubic = (x: number): number => x ** 3;
export const inOutQuart = (x: number): number =>
  x < 0.5 ? 8 * x ** 4 : 1 - (2 - 2 * x) ** 4 / 2;
export const outBack = (x: number): number =>
  1 + (TIMING.overshoot + 1) * (x - 1) ** 3 + TIMING.overshoot * (x - 1) ** 2;

export const moving = (
  kind: number,
  start: number,
  by: readonly [number, number],
  length: number,
  move: number,
): Motion => [
  kind,
  start,
  by[0],
  by[1],
  Math.round(move * 1000) + Math.min(length, 0.999),
];

export const popping = (
  start: number,
  at: V3,
  repeats: number,
  amount: number,
): Motion => [Kind.pop, start, at[0], at[1], repeats + amount];

export const rippling = (
  start: number,
  at: V3,
  repeats: number,
  reach: number,
): Motion => [Kind.ripple, start, at[0], at[1], repeats + reach];

export const travelled = (
  clock: Clock,
  start: number,
  length: number,
  move: number,
  kind: number,
): { readonly on: number; readonly s: number } => {
  const x = fract(loopOf(clock) - start);
  const u = clamp01((x - (length - move)) / move);
  return {
    on:
      smooth(0, TIMING.handoff, x) *
      (1 - smooth(length, length + TIMING.handoff, x)),
    s: kind === Kind.travel ? outQuart(u) : inOutQuart(u),
  };
};

export const gathered = (
  clock: Clock,
  start: number,
  length: number,
): number => {
  const x = fract(loopOf(clock) - start);
  return x < length
    ? outCubic(clamp01(x / TIMING.enter))
    : 1 - inCubic(clamp01((x - length) / TIMING.leave));
};
