import { clamp, mix, type When } from '../time/index.ts';
import type { Body } from './body.ts';

export interface LeaveOptions extends When {
  readonly to?: number;
  readonly lasts?: number;
}

const fasterAndFaster = (x: number) => clamp(x) ** 2.4;

export const leave = (
  body: Body,
  { to = 10, lasts = 0.6, ...when }: LeaveOptions = {},
) => {
  const start = body.startAt(when);
  const end = start + lasts;
  const { x, y, z } = body.stepOff(start);
  body.track.add({
    start,
    end,
    value: {
      scale: (t) => (t < end ? 1 : 0),
      x: () => x,
      y: (t) => mix(y, y + to, fasterAndFaster((t - start) / lasts)),
      z: () => z,
    },
  });
  return body.did('leave', start, end);
};
