import { cn } from '../../foundations/index.ts';
import { CONTROL } from '../../shared/index.ts';

/*
 * Every class Input draws with. The box is CONTROL, the field box a
 * Select's trigger shares: 44px under a thumb, 36px under a mouse, its
 * text always 16px so iOS doesn't zoom in. On its own an input is the
 * box; in a group the group is the box, and the input inside it goes
 * bare, so the ring, the border and the fade are drawn once.
 */

// A search input's own clear button, which InputClear replaces.
const NO_NATIVE_CLEAR = '[&::-webkit-search-cancel-button]:appearance-none';

/** An input on its own. */
export const INPUT_CLASS = cn(CONTROL, NO_NATIVE_CLEAR);

/** An input inside a group: just the text, filling the room it has. */
export const BARE_INPUT_CLASS = cn(
  'h-full w-full min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
  NO_NATIVE_CLEAR,
);

/**
 * A textarea: the same box, grown to about three lines, with the same
 * padding above and below the text as the height around a line of input.
 */
export const TEXTAREA_CLASS = cn(
  CONTROL,
  'h-auto min-h-24 items-start py-2.5 pointer-fine:h-auto pointer-fine:py-1.5',
);

/**
 * The box around an input, with text, icons or a clear button beside it.
 * It shows the ring while the input inside it has focus, not a button
 * beside it, and turns red while the input is invalid. A press on its
 * text or icons focuses the input.
 */
export const INPUT_GROUP_CLASS = cn(
  CONTROL,
  'cursor-text text-muted-foreground',
  'has-[input:focus-visible]:border-ring has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-1 has-[input:focus-visible]:outline-ring',
  'has-aria-invalid:border-destructive has-aria-invalid:outline-destructive',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

/**
 * Empties the input. A whole thumb's height at the group's end on touch;
 * a small square under a mouse.
 */
export const INPUT_CLEAR_CLASS = cn(
  '-me-3 flex h-full w-11 shrink-0 cursor-default items-center justify-center rounded-lg text-muted-foreground',
  'transition-[color,background-color] duration-150 ease-out',
  'hover:bg-accent hover:text-accent-foreground active:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'pointer-fine:-me-1.5 pointer-fine:size-6 pointer-fine:rounded-sm',
);
