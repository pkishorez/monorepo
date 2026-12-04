import { cn } from '../../foundations/index.ts';
import { ITEM } from '../../shared/index.ts';

/*
 * How the prompt editor draws. It has no box of its own: it sits in the
 * Composer's, set as the Composer's plain textarea is, so the one can
 * stand in for the other while CodeMirror loads without anything moving.
 * Tailwind needs every class written out, so each lives here whole.
 */

/**
 * Where the editor is drawn: body text, a control's height at least,
 * and the padding the textarea has, as variables the editor's own
 * stylesheet reads. Files dragged over it wash it, as a row under the
 * pointer is washed.
 */
export const HOST_CLASS =
  'relative flex min-h-control min-w-0 flex-col rounded-2xl text-body text-foreground [--prompt-x:0.75rem] [--prompt-y:0.625rem] pointer-fine:[--prompt-x:0.625rem] pointer-fine:[--prompt-y:0.375rem] data-dropping:bg-foreground/5';

/**
 * The picker over the composer: drawn in the box, just above it and as
 * wide as it, on a popup's surface, no taller than 20rem or the room the
 * screen shows there. Placed by CSS alone, it moves with the box. Its
 * head stays put while its list scrolls under it.
 */
export const PICKER_CLASS =
  'absolute -inset-x-px bottom-[calc(100%+0.5rem+1px)] z-overlay flex max-h-[min(20rem,var(--picker-room,20rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg outline-none';

/** The list in it, scrolling on its own, clear of the head. */
export const LIST_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1';

/**
 * The head: the list's name, how many match, and the control that
 * minimizes it, or opens it from the bar. As tall as a row, so a thumb
 * finds the control.
 */
export const HEAD_CLASS =
  'flex h-11 shrink-0 items-center gap-2 pr-1 pl-3 pointer-fine:h-9 pointer-fine:pl-2.5';
export const TITLE_CLASS = 'text-label text-foreground';
export const COUNT_CLASS =
  'rounded-full bg-foreground/7 px-1.5 text-caption text-muted-foreground tabular-nums';

/** The control at the head's end: a chevron with a thumb's room around it. */
export const MINIMIZE_CLASS = cn(
  'ml-auto grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'focus-visible:ring-2 focus-visible:ring-ring hover:bg-foreground/5 hover:text-foreground active:bg-foreground/7',
  '[&_svg]:size-4 pointer-fine:size-7',
);
export const BAR_CHEVRON_CLASS =
  'ml-auto grid size-11 shrink-0 place-items-center text-muted-foreground [&_svg]:size-4 pointer-fine:size-7';

/**
 * The bar the picker minimizes to: the head alone, on the popup's
 * surface, as wide as the box and just above it. A press anywhere on it
 * opens the list again.
 */
export const BAR_CLASS = cn(
  'absolute -inset-x-px bottom-[calc(100%+0.5rem+1px)] z-overlay block rounded-xl border border-border bg-popover text-left text-popover-foreground shadow-md outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'focus-visible:ring-2 focus-visible:ring-ring active:bg-muted',
);

/** A group's heading: small and quiet, above its items. */
export const GROUP_LABEL_CLASS =
  'px-2 pt-3 pb-1 text-caption font-medium text-muted-foreground first:pt-1';

/** One choice: its name, and what it does in a line under it. */
export const CHOICE_CLASS = cn(
  ITEM,
  'flex-col items-stretch justify-center gap-0 py-1.5',
);
export const CHOICE_NAME_CLASS = 'truncate';
export const CHOICE_MARK_CLASS = 'text-muted-foreground';
export const CHOICE_DESCRIPTION_CLASS =
  'truncate text-caption text-muted-foreground';

/** What shows when nothing matches. */
export const EMPTY_CLASS =
  'px-3 pt-1 pb-3 text-caption text-muted-foreground pointer-fine:px-2.5';

/** Read by a screen reader alone. */
export const HIDDEN_CLASS = 'sr-only';
