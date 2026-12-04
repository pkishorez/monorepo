import { cn } from '../../foundations/index.ts';

/*
 * Every class Checkbox draws with. The box is 20px under a thumb and 16px
 * under a mouse, and an invisible square around it, `after:`, makes the
 * target 44px on touch, with or without a label: a checkbox alone in a
 * table row still reaches it. Under a mouse the square goes, so close
 * rows never steal each other's clicks. The label around a checkbox is a
 * target too, as a native label is.
 */

const BOX =
  'relative inline-flex size-5 shrink-0 items-center justify-center rounded-[min(var(--radius-sm),25%)] border border-input bg-transparent text-primary-foreground outline-none pointer-fine:size-4';

const CHECKED =
  'data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary';

const HOVER = 'not-data-disabled:data-unchecked:hover:bg-accent';

const MOTION =
  'transition-[color,background-color,border-color] duration-150 ease-out';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

/** The invisible 44px square that makes the target on touch. */
const HIT_AREA =
  'after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 pointer-fine:after:hidden';

/** The box: drawn, sized, and its touch target. */
export const CHECKBOX_CLASS = cn(
  BOX,
  CHECKED,
  HOVER,
  MOTION,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

/**
 * The check or the dash, faded and scaled in as it appears. Under reduced
 * motion it only fades.
 */
export const INDICATOR_CLASS = cn(
  'flex items-center justify-center',
  '[&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0 pointer-fine:[&_svg]:size-3',
  'transition-[opacity,scale] duration-150 ease-out',
  'data-starting-style:scale-50 data-starting-style:opacity-0 data-ending-style:scale-50 data-ending-style:opacity-0',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

/** Checkboxes in a column: further apart under a thumb, closer under a mouse. */
export const GROUP_CLASS = 'flex flex-col gap-4 pointer-fine:gap-2';
