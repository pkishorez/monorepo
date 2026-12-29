import { settling, smooth } from '../kit.ts';
import { HOME, METRES } from './land.ts';
import { DESK } from './room.ts';
import { UPSTAIRS } from './home.ts';

/** The one wide picture the film rests in: 34 units, which is 136 metres. */
export const REST = {
  x: 0.4,
  y: 5,
  z: 0,
  turn: 0,
  tilt: 6.5,
  wide: 34,
  lens: 26,
} as const;

/** A place in the room upstairs, in metres from the middle of its floor. */
export const inRoom = (x: number, y: number, z: number) =>
  [
    HOME.x + (UPSTAIRS.x + x) / METRES,
    HOME.y + (UPSTAIRS.y + y) / METRES,
    HOME.z + (UPSTAIRS.z + z) / METRES,
  ] as const;

const [x, y, z] = inRoom(0, DESK.y + 0.2, DESK.z);
/** At the desk, as if you sit there. The picture is 1.4 metres wide. */
export const SEAT = {
  x,
  y,
  z,
  turn: -3,
  tilt: 7,
  wide: 0.36,
  lens: 36,
} as const;

const mix = (from: number, to: number, u: number) => from + (to - from) * u;

/**
 * The one long way from the desk to the whole town. The picture grows by the
 * same share every moment, and home stays in it all the way.
 */
export const pullBack = (goes: number, rests: number) =>
  Array.from({ length: 25 }, (_, i) => {
    const u = i / 24;
    const wide = SEAT.wide * (REST.wide / SEAT.wide) ** smooth(u);
    // It leaves the middle of the picture only little by little.
    const far = ((wide - SEAT.wide) / (REST.wide - SEAT.wide)) ** 1.35;
    return {
      at: mix(goes, rests, u),
      x: mix(SEAT.x, REST.x, far),
      y: mix(SEAT.y, REST.y, far),
      z: mix(SEAT.z, REST.z, far),
      turn: mix(SEAT.turn, REST.turn, smooth(u)),
      tilt: mix(SEAT.tilt, REST.tilt, smooth(u)),
      lens: mix(SEAT.lens, REST.lens, smooth(u)),
      wide,
      blur: wide * 0.006,
      focus: far * 2,
    };
  });

/** A place in front of the resting camera: across and up from -1 to 1, and how far off. */
export const inFront = (across: number, up: number, off: number) => {
  const rad = Math.PI / 180;
  const half = Math.tan((REST.lens / 2) * rad);
  const away = REST.wide / (16 / 9) / 2 / half;
  const [sin, cos] = [Math.sin(REST.tilt * rad), Math.cos(REST.tilt * rad)];
  const rise = up * half * off;
  return {
    x: REST.x + across * half * (16 / 9) * off,
    y: REST.y + away * sin - off * sin + rise * cos,
    z: REST.z + away * cos - off * cos - rise * sin,
  };
};

/** From 0 to 1 and back, for something that comes on the stage and goes. */
export const visit = (t: number, comes: number, goes: number) =>
  settling((t - comes) / 1.7) * (1 - smooth((t - goes) / 1.2));

/** Goes smoothly through values at times, and rests on the first and the last. */
export const through =
  (stops: readonly (readonly [at: number, value: number])[]) => (t: number) => {
    const next = stops.findIndex(([at]) => at > t);
    if (next <= 0) return stops.at(next)![1];
    const [[a, from], [b, to]] = [stops[next - 1]!, stops[next]!];
    return mix(from, to, smooth((t - a) / (b - a)));
  };
