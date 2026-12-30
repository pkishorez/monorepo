import { clamp, settle, smooth, type When } from '../time/index.ts';
import type { Body } from './body.ts';

export interface RiseOptions extends When {
  readonly lasts?: number;
}

const BELOW = 0.3;

const under = ({ block }: Body) => block.size[1] + BELOW;

export const rise = (body: Body, { lasts = 1, ...when }: RiseOptions = {}) => {
  const start = body.startAt(when);
  const end = start + lasts;
  const { y } = body.track.at(start);
  body.track.begin({ scale: 0 });
  body.track.add({
    start,
    end,
    value: {
      scale: () => 1,
      y: (t) => y - under(body) * (1 - settle((t - start) / lasts)),
    },
  });
  return body.did('rise', start, end);
};

export const sink = (
  body: Body,
  { lasts = 0.6, ...when }: RiseOptions = {},
) => {
  const start = body.startAt(when);
  const end = start + lasts;
  const { y } = body.track.at(start);
  body.track.add({
    start,
    end,
    value: {
      scale: (t) => (t < end ? 1 : 0),
      y: (t) => y - under(body) * smooth(clamp((t - start) / lasts)),
    },
  });
  return body.did('sink', start, end);
};
