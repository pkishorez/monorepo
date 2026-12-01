import { cn } from '../../foundations/index.ts';

/*
 * Every class Collapsible draws with. The trigger is a quiet line, as a
 * summary of what is folded under it: muted words, then a chevron that
 * points at them while closed and turns down once open. Under the
 * pointer, and open, the words take the ink's color. It is as tall as
 * its line, with an invisible band that makes the target 44px tall on
 * touch, which a mouse drops. The panel only shows or hides: a height
 * never animates, so it opens at once.
 */

/** The line that opens and closes the panel. */
export const TRIGGER_CLASS = cn(
  'group/collapsible relative flex max-w-full min-w-0 items-center gap-1.5 rounded-md text-start text-caption text-muted-foreground outline-none select-none',
  'transition-[color] duration-150 ease-out not-data-disabled:hover:text-foreground data-open:text-foreground',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

/** The chevron after the words: a quarter turn, at once, when open. */
export const CHEVRON_CLASS = 'group-data-open/collapsible:rotate-90';

/** What the trigger shows and hides. */
export const PANEL_CLASS = 'min-w-0';
