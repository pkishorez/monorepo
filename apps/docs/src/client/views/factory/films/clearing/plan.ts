import { ease, type Now, pop, type Thing } from '../../shared/index.ts';
import { BEGINS } from '../city/plan.ts';

export const PLOT = { wide: 17, deep: 7.4 } as const;
export const CLEARS = { from: 0.04, to: 0.24 } as const;

const FAR = 90;

export const arrived = (now: Now, late: number) =>
  now.arrival === 1 ? 1 : pop(now.arrival, late, late + 0.45, 1.1);

export const stays = (t: number) => 1 - ease(t, BEGINS - 0.02, BEGINS + 0.3);

export const STAYS = [BEGINS - 0.02, BEGINS + 0.3] as const;

export const plotted = (t: number) => 1 - ease(t, CLEARS.from, CLEARS.to);

export const standing =
  (now: Now) =>
  (t: number, { x, z }: Thing) =>
    arrived(now, Math.min(1, Math.hypot(x, z) / FAR) * 0.5) * stays(t);
