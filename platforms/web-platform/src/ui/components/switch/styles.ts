import { cn } from '../../foundations/index.ts';

/*
 * Every class Switch draws with. The track is 44 by 24px under a thumb
 * and 36 by 20px under a mouse; an invisible band across it, `after:`,
 * makes the target 44px tall on touch, with or without a label. Under a
 * mouse the band goes, so close rows never steal each other's clicks.
 *
 * The thumb and the track change together, in 200ms on the ease-out
 * curve. A switch is often tapped several times in a row, and each tap
 * turns the transition around from wherever the thumb is: ease-out starts
 * fast, so every turn answers at once, where an in-out curve would start
 * slowly again each time. Only the thumb's place and the track's color
 * change; the thumb keeps one color, lifted off the track by a shadow.
 * Under reduced motion the thumb jumps and only the color fades.
 */

const TRACK =
  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent outline-none pointer-fine:h-5 pointer-fine:w-9';

const COLOR =
  'data-unchecked:bg-muted-foreground/35 data-checked:bg-primary not-data-disabled:data-checked:hover:bg-primary/90 not-data-disabled:data-unchecked:hover:bg-muted-foreground/45';

const MOTION =
  'transition-[background-color,border-color] duration-200 ease-out';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

// The invisible band that makes the target 44px tall on touch. It reaches
// over the border, so it is 44px wide too.
const HIT_AREA =
  'after:absolute after:-inset-x-0.5 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden';

/** The track: drawn, sized, and its touch target. */
export const SWITCH_CLASS = cn(
  TRACK,
  COLOR,
  MOTION,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

/**
 * The thumb: the page's own color with a shadow, on the grey track and
 * the primary one alike. It slides the track's inner width less its own,
 * and the other way in a right-to-left page.
 */
export const THUMB_CLASS = cn(
  'pointer-events-none block size-5 rounded-full bg-background shadow-sm pointer-fine:size-4',
  'data-checked:translate-x-5 pointer-fine:data-checked:translate-x-4',
  'rtl:data-checked:-translate-x-5 rtl:pointer-fine:data-checked:-translate-x-4',
  'transition-[translate] duration-200 ease-out motion-reduce:transition-none',
);
