import { clamp, type When } from '../time/index.ts';
import type { Body } from './body.ts';
import { SETTLES, springBack } from './physics.ts';

export interface PressOptions extends When {
  readonly by?: number;
}

const DOWN = 0.12;
const HELD = 0.06;

const depth = (s: number) =>
  s < DOWN + HELD
    ? Math.sin((Math.PI / 2) * clamp(s / DOWN))
    : springBack(s - DOWN - HELD, 1);

export const press = (
  body: Body,
  { by = 0.08, ...when }: PressOptions = {},
) => {
  const start = body.startAt(when, ['flat']);
  const end = start + DOWN + HELD + SETTLES;
  body.track.add({
    start,
    end,
    value: { flat: (t) => by * depth(t - start) },
  });
  return { ...body.did('press', start, end), down: start + DOWN };
};
