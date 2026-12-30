import { clamp, mix, smooth, type When } from '../time/index.ts';
import type { Body } from './body.ts';
import { placeAt, type Spot, supportAt } from './places.ts';

export interface TravelOptions extends When {
  readonly lasts?: number;
  readonly arc?: number;
  readonly linger?: number;
  readonly lean?: boolean;
}

const LAG = 0.002;

const push = (x: number) => {
  const u = clamp(x);
  return 60 * u * (1 - u) * (1 - 2 * u);
};

const half = (x: number, drift: number) =>
  smooth(x) + drift * x ** 3 * (-4 + 7 * x - 3 * x * x);

const lingering = (x: number, drift: number) => {
  const u = clamp(x);
  return u < 0.5 ? half(2 * u, drift) / 2 : 1 - half(2 - 2 * u, drift) / 2;
};

export const travelTo = (
  body: Body,
  spot: Spot,
  { lasts, arc = 0, linger, lean = true, ...when }: TravelOptions = {},
) => {
  const { block, track } = body;
  const start = body.startAt(when);
  const a = body.stepOff(start);
  const [x, y, z] = placeAt(spot, block, start);
  const way = Math.hypot(x - a.x, y - a.y, z - a.z);
  const time = lasts ?? 0.5 + 0.3 * Math.sqrt(way);
  const end = start + time;
  const shareAt = (t: number) => {
    const u = (t - start) / time;
    return linger === undefined ? smooth(u) : lingering(u, linger);
  };
  const along = (from: number, to: number) => (t: number) =>
    mix(from, to, shareAt(t));
  const sway = (far: number) => (t: number) =>
    block.rolls || !lean
      ? 0
      : (-LAG * far * push((t - start) / time)) / time ** 2 / block.size[1];
  track.add({
    start,
    end,
    value: {
      x: along(a.x, x),
      y: (t) => {
        const share = shareAt(t);
        return mix(a.y, y, share) + arc * 4 * share * (1 - share);
      },
      z: along(a.z, z),
      swayX: sway(x - a.x),
      swayZ: sway(z - a.z),
    },
  });
  body.standOn(supportAt(spot), end);
  return body.did('travelTo', start, end);
};
