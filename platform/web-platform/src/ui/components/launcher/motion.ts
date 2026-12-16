import { EASINGS, SPRING } from '../../foundations/index.ts';

const OUT = EASINGS.find(({ name }) => name === 'out')!.curve;

const IN_OUT = EASINGS.find(({ name }) => name === 'in-out')!.curve;

export const OPENS = { duration: 0.25, ease: OUT } as const;

export const CLOSES = { duration: 0.2, ease: OUT } as const;

export const LETS_GO = SPRING;

export const GROWS = { duration: 0.25, ease: IN_OUT } as const;

export const FADES = { duration: 0.2, ease: OUT } as const;

export const FLICK = 500;

export const REVERSAL = 10;

export const PULL = 24;

export const HALF = 0.5;

export const SHEET_RADIUS = 32;

const SHARE = 0.35;
const PROJECTION = 0.15;

export const LOOKS_DONE = 0.98;

export type Detent = 'half' | 'full';

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(Math.max(value, low), high);

export const topOf = (detent: Detent, height: number) =>
  detent === 'full' ? 0 : Math.round(height * HALF);

export const sheetOf = (top: number, height: number, layout: number) => {
  const half = topOf('half', height);
  const edge = Math.min(top, half);
  return {
    drop: Math.max(0, top - half),
    edge,
    lift: edge - layout,
    dim: clamp(1 - (top - half) / Math.max(height - half, 1)),
  };
};

export const settleOf = (
  top: number,
  velocity: number,
  from: Detent,
  height: number,
): Detent | 'closed' => {
  const half = topOf('half', height);
  if (velocity >= FLICK)
    return from === 'full' && top < half ? 'half' : 'closed';
  if (velocity <= -FLICK) return 'full';
  const projected = top + velocity * PROJECTION;
  if (projected >= half + (height - half) * SHARE) return 'closed';
  return projected < half / 2 ? 'full' : 'half';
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
    queueMicrotask(stop);
    then();
  };
  const stop = value.on('change', (now) => {
    if (span === 0 || (now - from) / span >= LOOKS_DONE) arrive();
  });
  if (span === 0) arrive();
  return () => {
    done = true;
    stop();
  };
};
