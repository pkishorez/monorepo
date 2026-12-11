import type { Side } from './chapters.ts';

export const stretch =
  'flex min-h-[75svh] flex-col justify-center lg:min-h-svh';

export const compact =
  'flex min-h-[60svh] flex-col justify-center lg:min-h-[70svh]';

export const opening =
  'flex min-h-[calc(100svh-3.5rem)] flex-col justify-end lg:justify-center';

export const ending =
  'flex min-h-[75svh] flex-col justify-end lg:min-h-[calc(100svh-138px)] lg:justify-center';

export const halves =
  'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-16 lg:px-8';

export const card = (side: Side, first: boolean) =>
  [
    'max-lg:pb-10',
    first ? 'lg:max-w-none' : 'lg:max-w-md',
    side === 'left' ? 'lg:col-start-2' : '',
  ].join(' ');

export const curtain = [
  'pointer-events-none fixed inset-x-0 top-0 z-[2] lg:hidden',
  'h-[calc(max(40svh,min(55svh,100svh_-_23.75rem))_+_3rem)]',
  'bg-background backdrop-blur-sm',
  '[mask-image:linear-gradient(to_bottom,black_calc(100%_-_3rem),transparent)]',
  'opacity-0',
].join(' ');

export const backdrop = [
  'absolute inset-0 opacity-0',
  'max-lg:bottom-auto max-lg:h-[max(40svh,min(55svh,100svh_-_23.75rem))]',
  'max-lg:[mask-image:linear-gradient(to_bottom,black_75%,transparent)]',
].join(' ');
export const pool = 'absolute inset-0 bg-background';

const FALL = [
  [0, 1],
  [0.15, 0.97],
  [0.3, 0.88],
  [0.45, 0.72],
  [0.6, 0.5],
  [0.74, 0.29],
  [0.86, 0.12],
  [0.95, 0.03],
  [1, 0],
] as const;
export const POOL = `radial-gradient(calc(var(--grid-r) * 1.8) calc(var(--grid-r) * 1.8) at var(--grid-x) var(--grid-y), ${FALL.map(
  ([at, light]) =>
    `color-mix(in oklab, var(--field-light) ${light * 100}%, transparent) ${at * 100}%`,
).join(', ')})`;

export const grain =
  'absolute inset-0 opacity-(--field-grain) mix-blend-overlay';
export const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0.5 0 0 0 0.25 0.5 0 0 0 0.25 0.5 0 0 0 0.25 0 0 0 0 1'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

export const grid = [
  'absolute inset-0',
  'bg-[radial-gradient(circle,var(--field-grid)_1px,transparent_1.5px)] bg-size-[22px_22px]',
  '[mask-image:radial-gradient(var(--grid-r)_var(--grid-r)_at_var(--grid-x)_var(--grid-y),black_40%,transparent_100%)]',
].join(' ');

export const rise = [
  'pointer-events-none fixed inset-x-0 bottom-0 z-[2] h-10 lg:hidden',
  'bg-linear-to-t from-background to-transparent',
  'opacity-0',
].join(' ');
