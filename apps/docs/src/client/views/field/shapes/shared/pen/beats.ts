import { Kind, STORY } from './cloud.ts';
import type { Cloud, Motion, V3 } from './cloud.ts';
import { moving, popping, rippling } from './clock.ts';
import { ball, circle, stroke } from './strokes.ts';

export const sec = (seconds: number): number => seconds / STORY;

export const WAIT = 0.12;

export type Pops = { readonly at: number; readonly repeats?: number };

export function node(
  c: Cloud,
  at: V3,
  size: number,
  pops?: Pops,
  motion?: Motion,
  bright = 1.4,
): void {
  const repeats = pops?.repeats ?? 1;
  ball(
    c,
    c.n * 0.006 * size,
    at,
    0.022 * size,
    bright,
    pops ? popping(sec(pops.at), at, repeats, 0.6) : motion,
  );
  if (pops) ripples(c, at, 0.03 * size, pops);
}

export function ripples(c: Cloud, at: V3, r: number, pops: Pops): void {
  const ripple = rippling(sec(pops.at), at, pops.repeats ?? 1, 0.6);
  stroke(c, c.n * 0.012, circle(at, r, 'xy'), 0.9, () => ripple);
}

export function message(
  c: Cloud,
  from: V3,
  by: readonly [number, number],
  at: number,
  flight: number,
  kind: number = Kind.travel,
): void {
  const length = sec(WAIT + flight);
  ball(
    c,
    c.n * 0.004,
    from,
    0.016,
    2,
    moving(kind, sec(at), by, length, sec(flight)),
  );
  const TAIL = 48;
  for (let k = 1; k <= TAIL; k++) {
    const lag = (k / TAIL) * sec(0.12);
    const fade = (1 - k / TAIL) ** 1.6;
    ball(
      c,
      c.n * 0.0003,
      from,
      0.006,
      1.6 * fade,
      moving(kind, sec(at) + lag, by, length, sec(flight)),
    );
  }
}
