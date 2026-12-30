import { clamp, settle, type When } from '../time/index.ts';
import type { Body } from './body.ts';

export interface AppearOptions extends When {
  readonly lasts?: number;
}

const RISE = 0.14;

const change = (
  body: Body,
  what: string,
  start: number,
  lasts: number,
  { share, rise }: { share: (x: number) => number; rise: number },
) => {
  const end = start + lasts;
  const { y } = body.track.at(start);
  const { fades, size } = body.block;
  const shareAt = (t: number) => share(clamp((t - start) / lasts));
  body.track.add({
    start,
    end,
    value: fades
      ? {
          seen: shareAt,
          y: (t) => y - size[1] * rise * (1 - shareAt(t)),
        }
      : {
          scale: shareAt,
          y: (t) => y + (size[1] / 2) * (1 - shareAt(t)),
        },
  });
  return body.did(what, start, end);
};

export const appear = (
  body: Body,
  { lasts = 0.5, ...when }: AppearOptions = {},
) => {
  const start = body.startAt(when);
  body.track.begin(body.block.fades ? { seen: 0 } : { scale: 0 });
  return change(body, 'appear', start, lasts, { share: settle, rise: RISE });
};

export const vanish = (
  body: Body,
  { lasts = 0.25, ...when }: AppearOptions = {},
) =>
  change(body, 'vanish', body.startAt(when), lasts, {
    share: (x) => 1 - x * x,
    rise: 0,
  });
