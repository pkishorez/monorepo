import { clamp, smooth } from '../kit.ts';
import { HOME } from './land.ts';

const RAD = Math.PI / 180;
const RATIO = 16 / 9;

/** One unit is 4 metres of the real world. So big is one unit of the models of rooms, and of a real laptop. */
export const ROOM = 0.1875;
export const LAPTOP = 0.0144;

/** Where the laptop stands at home. */
export const DESK = {
  x: HOME.x + 0.06 * ROOM,
  y: HOME.y + 1.0 * ROOM,
  z: HOME.z - 1.53 * ROOM,
  turn: 15,
} as const;

/** Close on the laptop, with the window behind it. */
const NEAR = {
  x: DESK.x + 0.021,
  y: DESK.y + 0.031,
  z: DESK.z - 0.01,
  turn: 24,
  tilt: 4,
  wide: 0.168,
  lens: 36,
};
/** The whole town. The film rests here from the camera's one move to its end. */
export const REST = {
  x: 0,
  y: 4.5,
  z: 0,
  turn: 0,
  tilt: 6.5,
  wide: 30,
  lens: 26,
};

const AWAY = REST.wide / RATIO / 2 / Math.tan((REST.lens / 2) * RAD);
/** So far from the camera things are held up before the view. */
const HELD = AWAY * 0.1;

export interface Moments {
  /** While the files are away, the eye looks out of the window. */
  readonly out: readonly (readonly [at: number, share: number])[];
  /** The camera's one move. */
  readonly leaves: number;
  readonly arrives: number;
  /** The eye goes from the town to what is held before it, and back. */
  readonly sharp: readonly (readonly [at: number, share: number])[];
}

/** Goes smoothly through values at times, and rests on the first and the last. */
export const through =
  (stops: readonly (readonly [at: number, value: number])[]) => (t: number) => {
    const next = stops.findIndex(([at]) => at > t);
    if (next <= 0) return stops.at(next)?.[1] ?? 0;
    const [[a, from], [b, to]] = [stops[next - 1]!, stops[next]!];
    return from + (to - from) * smooth((t - a) / (b - a));
  };

/** How far from the camera the picture is sharp. */
const sharpAt = ({ sharp }: Moments, t: number) =>
  AWAY * (HELD / AWAY) ** through(sharp)(t);

/** The camera: still, out of the house in one move, and still again. */
export const shot = (when: Moments) => (t: number) => {
  const u = smooth((t - when.leaves) / (when.arrives - when.leaves));
  // A hardly noticed drift, while the laptop tells its story.
  const start = NEAR.wide * (1.03 - 0.03 * clamp(t / when.leaves));
  const wide = start * (REST.wide / start) ** u;
  const out = (wide - start) / (REST.wide - start);
  const go = (key: 'x' | 'y' | 'z') =>
    NEAR[key] + (REST[key] - NEAR[key]) * out;
  const swing = (key: 'tilt' | 'lens') =>
    NEAR[key] + (REST[key] - NEAR[key]) * u;
  // It has turned straight before it is out of the room, so it leaves through the middle.
  const early = smooth(
    (t - when.leaves) / ((when.arrives - when.leaves) * 0.55),
  );
  const away = sharpAt(when, t);
  return {
    x: go('x'),
    y: go('y'),
    z: go('z'),
    turn: NEAR.turn + (REST.turn - NEAR.turn) * early,
    tilt: swing('tilt'),
    lens: swing('lens'),
    wide,
    focus: u < 1 ? 0 : AWAY - away,
    // The nearer the eye looks, the smaller its opening, or the town would be only fog.
    blur:
      u < 1
        ? wide * (0.0045 + 0.0015 * u - 0.0035 * through(when.out)(t))
        : REST.wide * 0.0045 * (away / AWAY) ** 0.82,
  };
};

/** A place in front of the resting camera: across and up from -1 to 1, `off` from it. */
const inFront = (across: number, up: number, off: number) => {
  const half = Math.tan((REST.lens / 2) * RAD);
  const [sin, cos] = [Math.sin(REST.tilt * RAD), Math.cos(REST.tilt * RAD)];
  const rise = up * half * off;
  return {
    x: REST.x + across * half * RATIO * off,
    y: REST.y + AWAY * sin - off * sin + rise * cos,
    z: REST.z + AWAY * cos - off * cos - rise * sin,
  };
};

/** A thing held up before the camera: `share` of the picture's height is one unit of it. */
export const held = (
  across: number,
  up: number,
  share: number,
  off = HELD,
) => ({
  ...inFront(across, up, off),
  scale: share * 2 * Math.tan((REST.lens / 2) * RAD) * off,
});

/** A label stands where the eye looks, so it is sharp at any time, and never moves in the picture. */
export const label = (
  when: Moments,
  across: number,
  up: number,
  share: number,
  t: number,
) => held(across, up, share, sharpAt(when, t) * 1.001);

/** Where a place of the town is in the resting picture: across and up from -1 to 1. */
export const seenAt = (x: number, y: number, z: number) => {
  const half = Math.tan((REST.lens / 2) * RAD);
  const [sin, cos] = [Math.sin(REST.tilt * RAD), Math.cos(REST.tilt * RAD)];
  const [up, back] = [y - REST.y, z - REST.z];
  const deep = AWAY - (up * sin + back * cos);
  return {
    across: (x - REST.x) / (deep * half * RATIO),
    up: (up * cos - back * sin) / (deep * half),
  };
};
