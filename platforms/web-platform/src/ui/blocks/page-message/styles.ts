/*
 * Every class a page message draws with. Its parts sit at fixed places
 * under its top edge, whatever it says: the icon, the headline, room for
 * two lines of sentence, then room for one action. So going from one
 * message to the next moves nothing, and only what it says changes.
 */

/** The column, its top 88px under whatever is above it. */
export const MESSAGE_CLASS =
  'flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto overscroll-contain px-8 pt-22 pb-8 text-center';

/** A soft square around the icon, which is drawn at 28px. */
export const ICON_CLASS =
  'mb-4.5 grid size-16 shrink-0 place-items-center rounded-[18px] bg-muted text-muted-foreground [&_svg]:pointer-events-none [&_svg]:size-7 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]';

/** What is happening, in a few words. */
export const TITLE_CLASS = 'max-w-sm text-lede font-semibold text-balance';

/** What to do about it: a sentence, in room for two lines. */
export const TEXT_CLASS =
  'mt-1.5 min-h-12 max-w-xs text-body text-pretty wrap-break-word whitespace-pre-line text-muted-foreground select-text';

/** Room for one action, kept when there is none. */
export const ACTION_CLASS =
  'mt-4 grid min-h-control shrink-0 place-items-center text-muted-foreground';

/** Work that says how far it is. */
export const PROGRESS_CLASS =
  'h-1 w-42 overflow-hidden rounded-full bg-foreground/10';

/** How far, as a bar that grows from its start. */
export const BAR_CLASS =
  'block size-full origin-left rounded-full bg-foreground transition-transform duration-200 ease-out motion-reduce:transition-none rtl:origin-right';

/** What an action that did not work says, under it. */
export const NOTE_CLASS =
  'mt-3 max-w-xs text-caption text-pretty wrap-break-word text-muted-foreground';
