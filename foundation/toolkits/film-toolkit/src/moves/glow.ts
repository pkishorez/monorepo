import { mix, smooth, type When } from '../time/index.ts';
import type { Body } from './body.ts';

export interface GlowOptions extends When {
  readonly lasts?: number;
}

export const glow = (
  body: Body,
  to: number,
  { lasts = 0.4, ...when }: GlowOptions = {},
) => {
  const start = body.startAt(when, ['glow']);
  const end = start + lasts;
  const from = body.track.at(start).glow;
  body.track.add({
    start,
    end,
    value: { glow: (t) => mix(from, to, smooth((t - start) / lasts)) },
  });
  return body.did('glow', start, end);
};
