import { between, smooth } from './planet/index.ts';

export type Stop = {
  readonly lon: number;
  readonly lat: number;
  readonly from: number;
  readonly to: number;
  readonly apps: number;
};

export const STOPS: ReadonlyArray<Stop> = [
  { lon: -98, lat: 39, from: 0, to: 1.8, apps: 2 },
  { lon: -50, lat: -12, from: 4.2, to: 5.8, apps: 1 },
  { lon: 8, lat: 48, from: 8.4, to: 10, apps: 3 },
  { lon: 30, lat: 2, from: 12.2, to: 13.8, apps: 2 },
  { lon: 78, lat: 19, from: 16.2, to: 17.8, apps: 1 },
  { lon: 138, lat: 36, from: 20.4, to: 22, apps: 2 },
];

export const LAP = 26;

export const STILL_AT = 13.6;

export const STARTS_AT = LAP - 1.6;

const AWAY = { stop: 2, from: 11.8, to: 15.4 } as const;

const FALL = 0.32;

const LIFTED_AFTER = 16;

const DRIFT = 3;

const PULL_BACK = { near: 0.07, far: 0.16 } as const;

const SOFTENED = Array.from({ length: 13 }, (_, at) => {
  const side = (at - 6) / 6;
  return { by: side * 0.9, weight: Math.exp(-3 * side * side) };
});

const WEIGHT = SOFTENED.reduce((sum, { weight }) => sum + weight, 0);

export const within = (time: number) => ((time % LAP) + LAP) % LAP;

const eased = (far: number) =>
  far * far * far * (far * (6 * far - 15) + 10) * 0.86 + far * 0.14;

const lookAt = ({ lat }: Stop) => between(-4, lat * 0.8 + 4, 34);

const sharpView = (time: number) => {
  const laps = Math.floor(time / LAP);
  const now = time - laps * LAP;
  const at = STOPS.findLastIndex(({ from }) => from <= now);
  const stop = STOPS[at]!;
  const isLast = at === STOPS.length - 1;
  const next = STOPS[isLast ? 0 : at + 1]!;
  const turned = laps * 360;
  if (now < stop.to) {
    const far = (now - stop.from) / (stop.to - stop.from);
    return {
      lon: turned + stop.lon - DRIFT + 2 * DRIFT * far,
      lat: lookAt(stop),
      near: 1,
    };
  }
  const far = (now - stop.to) / ((isLast ? LAP : next.from) - stop.to);
  const from = stop.lon + DRIFT;
  const to = next.lon + (isLast ? 360 : 0) - DRIFT;
  return {
    lon: turned + from + (to - from) * eased(far),
    lat: lookAt(stop) + (lookAt(next) - lookAt(stop)) * eased(far),
    near:
      1 -
      (isLast ? PULL_BACK.far : PULL_BACK.near) * Math.sin(Math.PI * far) ** 2,
  };
};

export const viewAt = (time: number) =>
  SOFTENED.reduce(
    (sum, { by, weight }) => {
      const { lon, lat, near } = sharpView(time + by);
      const share = weight / WEIGHT;
      return {
        lon: sum.lon + lon * share,
        lat: sum.lat + lat * share,
        near: sum.near + near * share,
      };
    },
    { lon: 0, lat: 0, near: 0 },
  );

export type Computer = {
  readonly height: number;
  readonly shown: number;
  readonly on: number;
  readonly linked: number;
  readonly apps: ReadonlyArray<number>;
  readonly hasLanded: boolean;
};

export const computerAt = (index: number, time: number): Computer => {
  const stop = STOPS[index]!;
  const now = within(time);
  const since = within(now - stop.from + 1) - 1;
  const isHere = since < LIFTED_AFTER;
  const fallen = isHere ? between(0, since / FALL, 1) : 0;
  const away =
    index === AWAY.stop
      ? smooth(AWAY.from, AWAY.from + 0.35, now) -
        smooth(AWAY.to, AWAY.to + 0.35, now)
      : 0;
  return {
    height: 1 - fallen * fallen,
    shown: smooth(0, 0.6, fallen),
    on: 1 - away,
    linked: isHere ? smooth(FALL + 0.1, FALL + 0.75, since) * (1 - away) : 0,
    apps: Array.from({ length: stop.apps }, (_, app) =>
      isHere
        ? 1 - (1 - between(0, (since - 0.75 - app * 0.22) / 0.4, 1)) ** 3
        : 0,
    ),
    hasLanded: fallen === 1 && away < 0.5,
  };
};
