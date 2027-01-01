import type { Direction } from '../gesture/index.ts';

export type Fingers = number | readonly [min: number, max: number];

export type Edge = {
  readonly edge: 'top' | 'bottom' | 'left' | 'right';
  readonly within: number;
};

export type CommitRule = {
  readonly distance?: number;
  readonly velocity?: number;
};

/**
 * Why a Swipe Cancelled: the touch's Direction was not its own; the wrong
 * number of fingers were down as it locked, or one landed after; it lifted
 * without meeting its CommitRule; it lifted after coming back more than its
 * `reversal` from the furthest point it reached; or the Gesture was
 * Interrupted, by the browser or another zone.
 */
export type SwipeCancel =
  | 'direction'
  | 'fingers'
  | 'short'
  | 'reversed'
  | 'interrupted';

/** Where a Swipe was as its first finger lifted. */
export type SwipeRelease = {
  /** Px moved toward its direction, never below 0. */
  readonly offset: number;
  /** Px/s toward its direction; negative when moving back. */
  readonly velocity: number;
  /** Where its momentum would carry `offset`: for choosing where to settle. */
  readonly projected: number;
  /** The furthest `offset` reached: `furthest - offset` is how far the fingers came back. */
  readonly furthest: number;
};

export const VELOCITY_WINDOW = 100;

export const REST = 90;

const PROJECTION = 0.15;

export const DEFAULT_COMMIT: CommitRule = { distance: 80, velocity: 500 };

/** How far what a Swipe moves has to go, and how far along it already was as the fingers took it, both in px. */
export type Travel = { readonly span: number; readonly from?: number };

const SHARE = 0.4;
const FLICK = 500;
const RETURNING = -100;
export const TURNED_BACK = 10;

export const carries = (
  { span, from = 0 }: Travel,
  offset: number,
  velocity: number,
  furthest: number,
) =>
  (from + offset + velocity * PROJECTION >= span * SHARE ||
    velocity >= FLICK) &&
  velocity > RETURNING &&
  furthest - offset <= TURNED_BACK;

export type Movement = { readonly dx: number; readonly dy: number };

const AXES = {
  up: ['y', -1],
  down: ['y', 1],
  left: ['x', -1],
  right: ['x', 1],
} as const satisfies Record<Direction, readonly ['x' | 'y', 1 | -1]>;

export const movement = (fingers: ReadonlyArray<Movement>): Movement => {
  if (fingers.length === 0) return { dx: 0, dy: 0 };
  let dx = 0;
  let dy = 0;
  for (const finger of fingers) {
    dx += finger.dx;
    dy += finger.dy;
  }
  return { dx: dx / fingers.length, dy: dy / fingers.length };
};

export const along = (direction: Direction, move: Movement) => {
  const [axis, sign] = AXES[direction];
  return sign * (axis === 'x' ? move.dx : move.dy);
};

export const fingersMatch = (fingers: Fingers, count: number) =>
  typeof fingers === 'number'
    ? count === fingers
    : count >= fingers[0] && count <= fingers[1];

export const startsFrom = (
  from: Edge | undefined,
  point: { readonly x: number; readonly y: number },
  viewport: { readonly width: number; readonly height: number },
) => {
  if (from === undefined) return true;
  const { x, y } = point;
  switch (from.edge) {
    case 'left':
      return x <= from.within;
    case 'right':
      return x >= viewport.width - from.within;
    case 'top':
      return y <= from.within;
    case 'bottom':
      return y >= viewport.height - from.within;
  }
};

export const EDGE_STRIP = 24;

export const isOneFingerAt = (
  side: 'left' | 'right',
  strip: number,
  point: { readonly x: number },
  fingers: Iterable<{ readonly end?: unknown }>,
) =>
  [...fingers].filter((finger) => finger.end === undefined).length === 1 &&
  (side === 'left' ? point.x <= strip : point.x >= innerWidth - strip);

export const commits = (rule: CommitRule, offset: number, velocity: number) =>
  (rule.distance !== undefined && offset >= rule.distance) ||
  (rule.velocity !== undefined && velocity >= rule.velocity);

/**
 * Capped tension: `over` px pulled past where something may go, as the px it
 * moves.
 *
 * Each px gives less, and it never reaches `limit`.
 */
export const tension = (over: number, limit: number) =>
  limit <= 0 ? 0 : over / (1.5 + Math.abs(over) / limit);

export const release = (
  offset: number,
  velocity: number,
  furthest = offset,
): SwipeRelease => ({
  offset,
  velocity,
  projected: Math.max(0, offset + velocity * PROJECTION),
  furthest: Math.max(furthest, offset),
});

export const reversed = (
  reversal: number | undefined,
  offset: number,
  furthest: number,
) => reversal !== undefined && furthest - offset > reversal;

/**
 * How fast something is let go of, in px/s, from where it was over the last
 * 100ms; 0 once it has rested.
 *
 * `add` a value as it moves, then ask `at` the moment it is let go of.
 */
export const createVelocity = () => {
  let samples: Array<{ readonly t: number; readonly value: number }> = [];
  return {
    add: (t: number, value: number) => {
      samples = samples.filter((sample) => sample.t >= t - VELOCITY_WINDOW);
      samples.push({ t, value });
    },
    at: (t: number, value: number) => {
      const [oldest] = samples.filter(
        (sample) => sample.t >= t - VELOCITY_WINDOW,
      );
      const newest = samples.at(-1);
      if (oldest === undefined || t <= oldest.t) return 0;
      if (newest !== undefined && t - newest.t >= REST) return 0;
      return ((value - oldest.value) / (t - oldest.t)) * 1000;
    },
  };
};
