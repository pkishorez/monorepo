import { cn } from '../../foundations/index.ts';
import { ITEM, POPUP } from '../../shared/index.ts';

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

/** The picker at the caret: a popup no taller than 18rem. */
export const PICKER_CLASS = cn(
  POPUP,
  'max-h-[min(18rem,var(--available-height))] w-80 max-w-[calc(100vw-2rem)]',
);

/** One choice in it: its name, and what it does under it. */
export const CHOICE_CLASS = cn(
  ITEM,
  'flex-col items-start justify-center gap-0 py-1.5',
);
export const CHOICE_DESCRIPTION_CLASS =
  'line-clamp-2 text-caption text-muted-foreground';

/** Read by a screen reader alone. */
export const HIDDEN_CLASS = 'sr-only';
