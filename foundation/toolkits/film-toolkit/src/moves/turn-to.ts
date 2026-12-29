import { mix, smooth, type When } from '../time/index.ts';
import type { Body } from './body.ts';

export interface TurnOptions extends When {
  readonly lasts?: number;
}

export const turnTo = (
  body: Body,
  to: number,
  { lasts = 0.9, ...when }: TurnOptions = {},
) => {
  const start = body.startAt(when, ['turn']);
  const end = start + lasts;
  const from = body.track.at(start).turn;
  body.track.add({
    start,
    end,
    value: { turn: (t) => mix(from, to, smooth((t - start) / lasts)) },
  });
  return body.did('turnTo', start, end);
};
