import { clamp, mix, smooth, type When } from '../time/index.ts';
import type { Body, Vec3 } from './body.ts';
import { type Feel, give, GRAVITY, landing, STRETCH } from './physics.ts';
import { placeAt, type Spot, supportAt } from './places.ts';

export interface LeapOptions extends When {
  readonly up?: number;
}

const DIP = 0.2;
const HOLD = 0.06;
const PUSH = 0.07;
const LEAN = 0.07;
const HIGHER = 6;

const leap = (a: Vec3, b: Vec3, up: number, feel: Feel) => {
  const top = Math.max(a[1], b[1]) + up;
  const rises = Math.sqrt(2 * GRAVITY * (top - a[1]));
  const falls = Math.sqrt(2 * GRAVITY * (top - b[1]));
  const air = (rises + falls) / GRAVITY;
  const before = DIP + HOLD + PUSH;
  const stretch = (now: number) =>
    -STRETCH * (now / Math.max(rises, falls)) ** 2;
  const land = landing(falls, stretch(falls), feel);
  return {
    before,
    air,
    contacts: land.contacts,
    lasts: before + air + land.lasts,
    place: (s: number): Vec3 => {
      const now = clamp(s, 0, air);
      return [
        mix(a[0], b[0], now / air),
        s < air
          ? a[1] + rises * now - (GRAVITY * now * now) / 2
          : b[1] + land.above(s - air),
        mix(a[2], b[2], now / air),
      ];
    },
    flat: (s: number) => {
      if (s < 0)
        return mix(
          feel.soft * 0.8 * smooth((s + before) / DIP),
          stretch(rises),
          clamp(1 + s / PUSH) ** 2,
        );
      return s < air ? stretch(rises - GRAVITY * s) : land.flat(s - air);
    },
    sway: (s: number) => {
      if (s < 0)
        return mix(-smooth((s + before) / DIP), 0.6, clamp(1 + s / PUSH) ** 2);
      return s < air ? 0.6 * (1 - smooth(s / air)) : 0.6 * give(s - air);
    },
  };
};

type Path = ReturnType<typeof leap>;

const cutsThrough = (path: Path, body: Body, on: Body, to: Vec3, t: number) => {
  const { x, z } = on.at(t);
  const [w, , d] = on.block.size;
  const [mine, , deep] = body.block.size;
  return Array.from({ length: 60 }, (_, i) =>
    path.place((path.air * i) / 60),
  ).some(
    ([atX, atY, atZ]) =>
      Math.abs(atX - x) < w / 2 + mine * 0.4 &&
      Math.abs(atZ - z) < d / 2 + deep * 0.4 &&
      atY < to[1],
  );
};

export const leapTo = (
  body: Body,
  spot: Spot,
  { up = 1.2, ...when }: LeapOptions = {},
) => {
  const { block, track } = body;
  const start = body.startAt(when);
  const { x, y, z } = body.stepOff(start);
  const from: Vec3 = [x, y, z];
  const to = placeAt(spot, block, start);
  const on = supportAt(spot);
  let path = leap(from, to, up, block);
  for (
    let more = up;
    on && more < up + HIGHER && cutsThrough(path, body, on, to, start);
    more += 0.1
  )
    path = leap(from, to, more, block);
  const leaves = start + path.before;
  const lands = leaves + path.air;
  const end = start + path.lasts;
  const way = Math.hypot(to[0] - x, to[2] - z);
  const sway = (far: number) => (t: number) =>
    way === 0
      ? 0
      : ((LEAN * clamp(way / 2) * far) / way / block.size[1]) *
        path.sway(t - leaves);
  track.add({
    start,
    end,
    value: {
      x: (t) => path.place(t - leaves)[0],
      y: (t) => path.place(t - leaves)[1],
      z: (t) => path.place(t - leaves)[2],
      flat: (t) => path.flat(t - leaves),
      swayX: sway(to[0] - x),
      swayZ: sway(to[2] - z),
    },
  });
  body.land(on, lands, path.contacts);
  return { ...body.did('leapTo', start, end), leaves, lands };
};
