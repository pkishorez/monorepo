import { cn } from '../../foundations/index.ts';

/*
 * Every class RadioGroup draws with. A radio is a 20px circle under a
 * thumb and 16px under a mouse, and an invisible square around it,
 * `after:`, makes the target 44px on touch, with or without a label.
 * Under a mouse the square goes, so close rows never steal each other's
 * clicks. The label around a radio is a target too.
 *
 * Choosing a radio is quick and often repeated, so it answers at once:
 * the fill changes with no fade, and the dot is drawn by the radio itself
 * (`before:`), never added and removed. A dot that comes and goes would
 * wait for its exit before the next one shows, and fast taps would queue
 * up behind it.
 */

const CIRCLE =
  'relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-input bg-transparent outline-none pointer-fine:size-4';

const CHECKED = 'data-checked:border-primary data-checked:bg-primary';

// Only hover fades; checking doesn't.
const HOVER =
  'not-data-disabled:data-unchecked:hover:bg-accent data-unchecked:transition-colors data-unchecked:duration-150 data-unchecked:ease-out';

// The dot: hidden at half size, and grown to full the moment the radio is
// checked. A transition, so a tap mid-way turns it around rather than
// starting over. Unchecked, it goes at once. Under reduced motion it only
// appears.
const DOT = cn(
  "before:block before:size-2 before:rounded-full before:bg-primary-foreground before:content-[''] pointer-fine:before:size-1.5",
  'before:scale-50 before:opacity-0',
  'data-checked:before:scale-100 data-checked:before:opacity-100',
  'data-checked:before:transition-[scale,opacity] data-checked:before:duration-150 data-checked:before:ease-out',
  'motion-reduce:before:scale-100 motion-reduce:data-checked:before:transition-none',
);

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

// The invisible 44px square that makes the target on touch.
const HIT_AREA =
  'after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 pointer-fine:after:hidden';

/** One radio: drawn, sized, and its touch target. */
export const RADIO_CLASS = cn(
  CIRCLE,
  CHECKED,
  HOVER,
  DOT,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

/** Radios in a column: further apart under a thumb, closer under a mouse. */
export const GROUP_CLASS = 'flex flex-col gap-4 pointer-fine:gap-2';
