import type { SwipeRelease } from '@kestack/use-gesture/types';
import { EASINGS, SPRING } from '../../foundations/index.ts';

const OUT = EASINGS.find(({ name }) => name === 'out')!.curve;

const IN_OUT = EASINGS.find(({ name }) => name === 'in-out')!.curve;

export const OPENS = {
  type: 'spring',
  visualDuration: 0.4,
  bounce: 0,
} as const;

export const CLOSES = { duration: 0.2, ease: OUT } as const;

export const LETS_GO = SPRING;

export const GROWS = { duration: 0.25, ease: IN_OUT } as const;

export const PRESSED_SCALE = 0.97;

export const PRESSES = { duration: 0.15, ease: OUT } as const;

export const CONTENT_FROM = 0.7;

export const CONTENT_STAGGER = 0.04;

export const CONTENT_COMES = { duration: 0.15, ease: OUT } as const;

export const CONTENT_RISE = 6;

export const CONTENT_LEAVES = { duration: 0.08, ease: OUT } as const;

export const FILL_FADES_BY = 0.35;

export const TURNS = 45;

export const FADES = { duration: 0.2, ease: OUT } as const;

export const DRAG_SHRINKS = 0.08;

export const FLICK = 500;

export const REVERSAL = 10;

export const PULL = 24;

export const EDGE = 20;

const SHARE = 0.35;
const RETURNING = -100;
const PROJECTION = 0.15;

export const LOOKS_DONE = 0.98;

export const passes = (at: number, release: SwipeRelease, span: number) =>
  (at + release.velocity * PROJECTION >= span * SHARE ||
    release.velocity >= FLICK) &&
  release.velocity > RETURNING &&
  release.furthest - release.offset <= REVERSAL;

export type Rect = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

export type Geometry = {
  readonly width: number;
  readonly height: number;
  readonly button: Rect;
  readonly side: Rect;
  readonly full: Rect;
  readonly radius: number;
  readonly head: number;
};

const NOWHERE: Rect = { left: 0, top: 0, right: 0, bottom: 0 };

export const NO_GEOMETRY: Geometry = {
  width: 0,
  height: 0,
  button: NOWHERE,
  side: NOWHERE,
  full: NOWHERE,
  radius: 0,
  head: 0,
};

const between = (from: number, to: number, at: number) =>
  from + (to - from) * at;

const blend = (from: Rect, to: Rect, at: number): Rect => ({
  left: between(from.left, to.left, at),
  top: between(from.top, to.top, at),
  right: between(from.right, to.right, at),
  bottom: between(from.bottom, to.bottom, at),
});

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(Math.max(value, low), high);

export const panelOf = (geometry: Geometry, grown: number) =>
  blend(geometry.side, geometry.full, grown);

export const rectOf = (geometry: Geometry, opened: number, grown: number) =>
  blend(geometry.button, panelOf(geometry, grown), opened);

export const BUTTON_SIZE = 56;

export const clipOf = (geometry: Geometry, opened: number, grown: number) => {
  const rect = rectOf(geometry, opened, grown);
  const radius = between(BUTTON_SIZE / 2, geometry.radius, clamp(opened));
  return `inset(${rect.top}px ${geometry.width - rect.right}px ${geometry.height - rect.bottom}px ${rect.left}px round ${radius}px)`;
};

export const CROSS_INSET = BUTTON_SIZE / 2;

export const crossOf = (geometry: Geometry, opened: number, grown: number) => {
  const rect = rectOf(geometry, opened, grown);
  return {
    x: rect.right - CROSS_INSET,
    y: rect.top + CROSS_INSET + geometry.head * clamp(opened),
  };
};

export const fillOf = (opened: number) => clamp(1 - opened / FILL_FADES_BY);

export const shrunkOf = (offset: number, span: number) =>
  1 - DRAG_SHRINKS * clamp(offset / Math.max(span, 1));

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
