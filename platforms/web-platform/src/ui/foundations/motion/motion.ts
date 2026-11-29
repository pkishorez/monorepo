/*
 * How things move in the new UI: three easing curves, four durations and one
 * spring. Motion is feedback, not decoration: most changes don't animate
 * at all, and the ones that do are short. The curves keep Tailwind's
 * names, `ease-out`, `ease-in-out` and `ease-in`, with our values; the
 * durations are Tailwind's own `duration-*` classes, limited to four.
 * This list is the source: `motion.css` is generated from it.
 */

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
    uses: ['Menus opening', 'Dialogs', 'Toasts', 'Tooltips'],
  },
  {
    name: 'in-out',
    title: 'In-out',
    curve: [0.645, 0.045, 0.355, 1],
    what: 'Speeds up, then brakes. For something already on screen that moves or changes size.',
    uses: ['Reordering', 'Tab indicator', 'Panels resizing'],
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

/**
 * The spring for anything that follows a finger, for Motion's
 * `transition`: unlike a curve, it carries on from the speed a drag let
 * go at, and it never bounces.
 */
export const SPRING = {
  type: 'spring',
  visualDuration: 0.5,
  bounce: 0,
} as const;

/** How long an exit takes after an entrance of `ms`: the step below it, as exits are quieter. */
export const exitOf = (ms: number): number =>
  DURATIONS.findLast((duration) => duration.ms < ms)?.ms ?? ms;
