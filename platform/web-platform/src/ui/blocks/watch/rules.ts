import type { SwipeRelease } from '@kestack/use-gesture/types';

export const FLICK = 500;

export const REVERSAL = 10;

export const PULL = 24;

const SHARE = 0.35;
const RETURNING = -100;
const PROJECTION = 0.15;

export const passes = (at: number, release: SwipeRelease, span: number) =>
  (at + release.velocity * PROJECTION >= span * SHARE ||
    release.velocity >= FLICK) &&
  release.velocity > RETURNING &&
  release.furthest - release.offset <= REVERSAL;

export type Box = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
};

export type Geometry = { readonly full: Box; readonly mini: Box };

const NOWHERE: Box = { left: 0, top: 0, width: 0, height: 0, radius: 0 };

export const NO_GEOMETRY: Geometry = { full: NOWHERE, mini: NOWHERE };

const between = (from: number, to: number, at: number) =>
  from + (to - from) * at;

export const travel = (geometry: Geometry) =>
  Math.max(geometry.mini.top - geometry.full.top, 1);

export const place = (geometry: Geometry, shrunk: number, lift: number) => {
  const { full, mini } = geometry;
  const scale = between(
    1,
    full.width > 0 && mini.width > 0 ? mini.width / full.width : 1,
    shrunk,
  );
  return {
    x: (mini.left - full.left) * shrunk,
    y: (mini.top - full.top) * shrunk + lift,
    scale,
    radius: between(full.radius, mini.radius, shrunk) / scale,
  };
};

export const nearly = (
  value: {
    readonly get: () => number;
    readonly on: (event: 'change', each: (now: number) => void) => () => void;
  },
  to: number,
  then: () => void,
) => {
  const from = value.get();
  const span = to - from;
  let done = false;
  const arrive = () => {
    if (done) return;
    done = true;
    stop();
    then();
  };
  const stop = value.on('change', (now) => {
    if (span === 0 || (now - from) / span >= 0.98) arrive();
  });
  if (span === 0) arrive();
  return arrive;
};
