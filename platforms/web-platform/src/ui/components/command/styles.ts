import { cn } from '../../foundations/index.ts';
import { ITEM } from '../../shared/index.ts';

/*
 * Every class Command draws with. On its own it is a surface like a
 * popup: a search row over a list that scrolls inside itself. Each
 * command is the row every list shares, so a command, a menu item and a
 * select's option look alike. In a CommandDialog it gives up its own
 * edge and fill to the dialog's.
 *
 * Nothing in it animates: a command menu is opened many times a day, and
 * a list that moves as it narrows would make each search slower to read.
 */

/** The command menu: a search row over its list. */
export const COMMAND_CLASS =
  'flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground';

/** The row the search field sits in, with its icon, over a line. */
export const INPUT_ROW_CLASS =
  'flex shrink-0 items-center gap-2 border-b border-border px-3 text-muted-foreground pointer-fine:px-2.5 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

/**
 * The search field: a control's height and text, 44px and 16px under a
 * thumb, so iOS never zooms in on it, and 36px and 14px under a mouse.
 */
export const INPUT_CLASS =
  'h-control min-w-0 flex-1 bg-transparent text-control text-foreground outline-none placeholder:text-muted-foreground';

/**
 * Where the list scrolls: no taller than 320px, or half the screen. Its
 * edges fade where there is more to scroll past them, so a row is never
 * cut flush by the edge, and the fade itself says the list goes on: at
 * the bottom while there is more below, at the top once it has scrolled.
 */
export const LIST_AREA_CLASS = cn(
  'max-h-[min(20rem,50dvh)]',
  '[--fade:1.5rem]',
  '[&[data-overflow-y]:not([data-at-y-start])]:[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade))]',
  '[&[data-overflow-y]:not([data-at-y-end])]:[mask-image:linear-gradient(to_bottom,black_calc(100%-var(--fade)),transparent)]',
  '[&[data-overflow-y]:not([data-at-y-start]):not([data-at-y-end])]:[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade),black_calc(100%-var(--fade)),transparent)]',
);

/**
 * The list itself: 6px from the sides and 8px from the ends, so the
 * first and last rows sit clear of the edges, and a highlighted row
 * scrolled into view keeps that room. A finger moves it only up and down.
 */
export const LIST_CLASS = 'touch-pan-y scroll-py-2 px-1.5 py-2';

/**
 * What shows while no command matches, or while results load. UI SDK
 * keeps it in the page, empty, the rest of the time, so it is hidden
 * then rather than leaving a gap over the list.
 */
export const EMPTY_CLASS =
  'hidden px-3 py-6 text-center text-control text-muted-foreground data-empty:block data-loading:block';

/** A group of commands. */
export const GROUP_CLASS = 'flex flex-col';

/** The name over a group, as a menu's group is named. */
export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

/** A command, dimmed while the action it started runs. */
export const ITEM_CLASS = cn(
  ITEM,
  'data-pending:cursor-progress data-pending:opacity-60',
);

/** A command's text, the letters the search matched drawn heavier. */
export const ITEM_TEXT_CLASS =
  'min-w-0 truncate [&_mark]:bg-transparent [&_mark]:font-semibold [&_mark]:text-current';

/**
 * A command's shortcut, at the row's end, and only where a keyboard is
 * likely, as a menu's shortcut is.
 */
export const SHORTCUT_CLASS = 'ms-auto hidden pointer-fine:inline-flex';

/** A line between groups. */
export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';

/**
 * The dialog a CommandDialog opens: no padding, as wide as a search
 * wants, held near the top of the screen so it doesn't jump as the list
 * narrows, and the command inside it drawn on the dialog's surface. A
 * finger dragged on it moves nothing but the list, so the page behind
 * never scrolls, iOS's included.
 */
export const DIALOG_CLASS = cn(
  'mt-[12dvh] mb-auto max-w-lg touch-none gap-0 overflow-hidden p-0',
  '[&>[data-slot=command]]:rounded-none [&>[data-slot=command]]:border-0 [&>[data-slot=command]]:bg-transparent',
);

/** The dialog's title and description: read by screen readers, not shown. */
export const HIDDEN_CLASS = 'sr-only';
