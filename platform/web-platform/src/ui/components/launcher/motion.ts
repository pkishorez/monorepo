import { EASINGS, SPRING } from '../../foundations/index.ts';
import { CLOSES } from '../shared/index.ts';

const IN_OUT = EASINGS.find(({ name }) => name === 'in-out')!.curve;

export const LETS_GO = SPRING;

export const GROWS = { duration: 0.25, ease: IN_OUT } as const;

export const FADES = CLOSES;

export const FLICK = 500;

export const REVERSAL = 10;

export const PULL = 24;

const SHARE = 0.35;
const PROJECTION = 0.15;

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(Math.max(value, low), high);

export const dimOf = (x: number, width: number) =>
  clamp(1 - x / Math.max(width, 1));

export const swipedAway = (x: number, velocity: number, width: number) => {
  if (velocity >= FLICK) return true;
  if (velocity <= -FLICK) return false;
  return x + velocity * PROJECTION >= width * SHARE;
};

export type Rect = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

export type Geometry = {
  readonly width: number;
  readonly height: number;
  readonly side: Rect;
  readonly full: Rect;
  readonly radius: number;
};

const NOWHERE: Rect = { left: 0, top: 0, right: 0, bottom: 0 };

export const NO_GEOMETRY: Geometry = {
  width: 0,
  height: 0,
  side: NOWHERE,
  full: NOWHERE,
  radius: 0,
};

const between = (from: number, to: number, at: number) =>
  from + (to - from) * at;

export const panelOf = (geometry: Geometry, grown: number): Rect => ({
  left: between(geometry.side.left, geometry.full.left, grown),
  top: between(geometry.side.top, geometry.full.top, grown),
  right: between(geometry.side.right, geometry.full.right, grown),
  bottom: between(geometry.side.bottom, geometry.full.bottom, grown),
});

export const clipOf = (geometry: Geometry, grown: number) => {
  const rect = panelOf(geometry, grown);
  return `inset(${rect.top}px ${geometry.width - rect.right}px ${geometry.height - rect.bottom}px ${rect.left}px round ${geometry.radius}px)`;
};

export const SLIDE_PAST = 24;

export const awayOf = (geometry: Geometry, grown: number) =>
  geometry.width - panelOf(geometry, grown).left + SLIDE_PAST;

export const WIDTH = { least: 360, first: 420, most: 960, room: 120 } as const;

export const widthIn = (wanted: number, box: number) =>
  Math.round(
    clamp(
      wanted,
      WIDTH.least,
      Math.max(WIDTH.least, Math.min(WIDTH.most, box - WIDTH.room)),
    ),
  );
