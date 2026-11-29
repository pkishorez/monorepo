import { cn } from '../../foundations/index.ts';
import { CONTROL, ITEM, POPUP } from '../../shared/index.ts';

/*
 * Every class Select draws with. The trigger is the same box an Input is
 * typed in, so a form's fields line up whichever kind each is. The list
 * is the layer every popup shares, at least as wide as the trigger, and
 * each option is the row every list shares. Sizes follow the pointer, as
 * the shared surfaces do.
 */

/** The box that shows the value and opens the list. */
export const TRIGGER_CLASS = cn(
  CONTROL,
  'cursor-default justify-between text-start select-none',
  // Open, it lifts above the dim it casts on the rest of the page, filled
  // so the dimmed page doesn't show through it.
  'relative aria-expanded:z-lifted aria-expanded:bg-background',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
);

/** The chevron at the trigger's end. */
export const CHEVRON_CLASS =
  'pointer-events-none size-4 shrink-0 text-muted-foreground';

/** The chosen option's label, or the placeholder in a quieter color. */
export const VALUE_CLASS =
  'min-w-0 flex-1 truncate data-placeholder:text-muted-foreground';

/** The list of options. */
export const CONTENT_CLASS = cn(POPUP, 'min-w-(--anchor-width)');

/** An option, with room at its end for the check. */
export const ITEM_CLASS = cn(ITEM, 'pe-2 pointer-fine:pe-1.5');

/** The check on the chosen option. */
export const INDICATOR_CLASS = 'ms-auto flex items-center';

/** What names the select, when no Field does. */
export const LABEL_CLASS =
  'w-fit text-label text-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50';

/** The name over a group of options. */
export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

/** A line between options or groups. */
export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';
