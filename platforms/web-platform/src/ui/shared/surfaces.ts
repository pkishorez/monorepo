import { cn } from '../foundations/index.ts';

/*
 * The surfaces more than one component draws: the box a value is typed
 * or picked in, the layer that floats above the page, and a row in that
 * layer. Each is sized for a thumb first and tightens under a mouse with
 * `pointer-fine:`, like Button.
 */

/** The box an Input is typed in and a Select's value shows in. */
export const CONTROL = cn(
  'flex h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-body',
  'transition-[color,background-color,border-color] duration-150 ease-out',
  'outline-none placeholder:text-muted-foreground',
  'focus-visible:border-ring focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring',
  'aria-invalid:border-destructive aria-invalid:outline-destructive data-invalid:border-destructive data-invalid:outline-destructive',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50',
  'pointer-fine:h-9',
);

/**
 * A layer floating above the page, such as a menu's or a select's list:
 * no taller than the room beside its trigger, scrolling inside itself
 * when it holds more. It scales and fades from its trigger.
 */
export const POPUP = cn(
  'flex max-h-(--available-height) min-w-48 flex-col overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none',
  'origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

/** A row in a popup: a menu item or a select option. */
export const ITEM = cn(
  'relative flex min-h-11 shrink-0 cursor-default items-center gap-2 rounded-lg px-3 text-body outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'data-highlighted:bg-accent data-highlighted:text-accent-foreground',
  'data-disabled:pointer-events-none data-disabled:opacity-50',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  'pointer-fine:min-h-8 pointer-fine:px-2 pointer-fine:text-label pointer-fine:font-normal',
);
