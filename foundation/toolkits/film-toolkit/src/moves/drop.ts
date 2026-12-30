import { clamp, type When } from '../time/index.ts';
import type { Body } from './body.ts';
import { type Feel, GRAVITY, landing, STRETCH } from './physics.ts';

export interface DropOptions extends When {
  readonly from?: number;
  readonly lands?: number;
}

const fall = (high: number, feel: Feel) => {
  const air = Math.sqrt((2 * high) / GRAVITY);
  const land = landing(GRAVITY * air, -STRETCH, feel);
  return {
    air,
    contacts: land.contacts,
    lasts: air + land.lasts,
    above: (s: number) =>
      s < air
        ? high - (GRAVITY * Math.max(0, s) ** 2) / 2
        : land.above(s - air),
    flat: (s: number) =>
      s < air ? -STRETCH * clamp(s / air) ** 2 : land.flat(s - air),
  };
};

export const drop = (
  body: Body,
  { from = 10, lands: on, ...when }: DropOptions = {},
) => {
  const path = fall(from, body.block);
  const start = body.startAt(
    on === undefined ? when : { at: Math.max(0, on - path.air) },
  );
  const { y } = body.track.at(start);
  const lands = start + path.air;
  const end = start + path.lasts;
  body.track.begin({ scale: 0 });
  body.track.add({
    start,
    end,
    value: {
      scale: () => 1,
      y: (t) => y + path.above(t - start),
      flat: (t) => path.flat(t - start),
    },
  });
  body.land(body.standsOn, lands, path.contacts);
  return { ...body.did('drop', start, end), lands };
};
