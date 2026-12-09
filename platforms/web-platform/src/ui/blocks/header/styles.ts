/*
 * How a header draws: a solid row under the notch, 52px at every pointer,
 * with a hairline at its foot once something scrolls under it.
 */

/** The header: solid, under the notch, a hairline once something scrolls under it. */
export const HEADER_CLASS =
  "relative z-sticky shrink-0 bg-background pt-[env(safe-area-inset-top)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-[under]:after:opacity-100";

/** Its row: 52px, its edges 4px in, past the side safe areas. */
export const ROW_CLASS =
  'flex h-13 items-center gap-1 pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))]';

/** The title and its subtitle, taking the room left; on the 16px gutter when nothing is before it. */
export const TITLE_CLASS = 'flex min-w-0 flex-1 flex-col pl-1 first:pl-3';
export const TITLE_TEXT_CLASS = 'truncate text-bar';
export const SUBTITLE_CLASS =
  'truncate text-[12px] leading-4 text-muted-foreground';

/** Its buttons at the end, their edge 4px in. */
export const ACTIONS_CLASS = 'flex shrink-0 items-center';

/** Where a `bar` Dock moves to from `md`, at the row's end; nothing while empty. */
export const DOCK_SLOT_CLASS =
  'flex shrink-0 items-center empty:hidden last:pr-3';
