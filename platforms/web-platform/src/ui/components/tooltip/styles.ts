import { cn } from '../../foundations/index.ts';

/*
 * Every class Tooltip draws with. The tip is a small label in the ink's
 * own color, the page's color on it, so it reads over anything. It grows
 * a little out of its trigger and fades, in 200ms on the ease-out curve,
 * as every small layer that floats does; it leaves quicker. One that
 * opens at once, as the next one along a toolbar does, doesn't move at
 * all. It sits in the browser's top layer, above everything, on its own.
 */

/** The tip: a few words, on one or two lines. */
export const CONTENT_CLASS = cn(
  'max-w-64 rounded-md bg-foreground px-2.5 py-1 text-caption text-balance text-background',
  'origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'data-instant:transition-none',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

/** A shortcut after the words, a little fainter. */
export const SHORTCUT_CLASS = 'ms-2 opacity-70';
