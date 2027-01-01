/** A cubic Bézier curve: the two control points, x1, y1, x2, y2. */
export type Curve = readonly [number, number, number, number];

export type Easing = {
  /** What goes after `ease-`. */
  readonly name: 'out' | 'in-out' | 'in';
  readonly title: string;
  readonly curve: Curve;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export type Duration = {
  readonly ms: number;
  readonly title: string;
  readonly what: string;
  readonly uses: ReadonlyArray<string>;
};

export const EASINGS = [
  {
    name: 'out',
    title: 'Out',
    curve: [0.32, 0.72, 0, 1],
    what: 'Starts fast and settles. The fast start reads as an instant answer to the click, so it is the curve for anything appearing or leaving.',
    uses: ['Menus opening', 'Dialogs', 'Toasts', 'Tooltips', 'Tab indicator'],
  },
  {
    name: 'in-out',
    title: 'In-out',
    curve: [0.645, 0.045, 0.355, 1],
    what: 'Speeds up, then brakes. For something already on screen that moves or changes size.',
    uses: ['Reordering', 'Panels resizing'],
  },
  {
    name: 'in',
    title: 'In',
    curve: [0.55, 0.055, 0.675, 0.19],
    what: 'Starts slow. Only for a short, quiet exit, 150ms at most, after an Out entrance. Never on anything that appears.',
    uses: ['Menu closing', 'Tooltip leaving'],
  },
] as const satisfies ReadonlyArray<Easing>;

export const DURATIONS = [
  {
    ms: 150,
    title: 'Press',
    what: 'Hover, press and color changes: what answers a pointer.',
    uses: ['Button hover', 'Press', 'Radio dot'],
  },
  {
    ms: 200,
    title: 'Float',
    what: 'Small layers that float above the page.',
    uses: ['Tooltips', 'Menus', 'Toasts', 'Switch thumb'],
  },
  {
    ms: 250,
    title: 'Panel',
    what: 'Bigger layers that cover part of the screen.',
    uses: ['Dialogs', 'Drawers', 'Sheets'],
  },
  {
    ms: 350,
    title: 'Page',
    what: 'Moving between pages: the one thing allowed past 300ms.',
    uses: ['Page transitions'],
  },
] as const satisfies ReadonlyArray<Duration>;

export const LOADING_AFTER = 500;

export const PAIR = {
  quickMs: 640,
  together: 0.597,
  reach: 29.85,
} as const;

const PAIR_STEPS = 56;

const pull = (progress: number) => progress ** 2.3 * (1 - progress) ** 1.4;

export const PAIR_CURVE: ReadonlyArray<number> = (() => {
  const between = 50;
  const total = PAIR_STEPS * between;
  let gone = 0;
  const travelled = Array.from({ length: total }, (_, step) => {
    gone += pull((step + 0.5) / total);
    return gone;
  });
  return Array.from({ length: PAIR_STEPS + 1 }, (_, step) =>
    step === 0 ? 0 : travelled[step * between - 1]! / gone,
  );
})();

export const PUNCH = {
  shownMs: 600,
  markMs: 240,
  fadeMs: 130,
  contentMs: 200,
  contentAfterMs: 100,
  scale: 9,
  from: 0.94,
} as const;

export const SAVED = {
  shownMs: 1200,
  landed: 35,
  leaves: 70,
  from: 0.4,
} as const;

/**
 * The spring for anything that follows a finger, for Motion's
 * `transition`: unlike a curve, it carries on from the speed a drag let
 * go at, and it never bounces.
 */
export const SPRING = {
  type: 'spring',
  visualDuration: 0.2,
  bounce: 0,
} as const;

const LAND = { steps: 40, damping: 0.55, settled: 4.6 } as const;

export const LAND_CURVE: ReadonlyArray<number> = Array.from(
  { length: LAND.steps + 1 },
  (_, step) => {
    if (step === 0) return 0;
    if (step === LAND.steps) return 1;
    const decay = (LAND.settled * step) / LAND.steps;
    const swing = Math.sqrt(1 - LAND.damping ** 2) / LAND.damping;
    return (
      1 -
      Math.exp(-decay) *
        (Math.cos(swing * decay) + Math.sin(swing * decay) / swing)
    );
  },
);

export const PRESS = {
  downMs: 70,
  landMs: 420,
  depth: -0.05,
  mouse: { share: 0.3, landMs: 150 },
} as const;

/** How long an exit takes after an entrance of `ms`: the step below it, as exits are quieter. */
export const exitOf = (ms: number): number =>
  DURATIONS.findLast((duration) => duration.ms < ms)?.ms ?? ms;
