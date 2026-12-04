/*
 * Every class Diff draws with, beside the box it shares with Code
 * (`highlight/styles.ts`): a row per line, what it adds on a green wash
 * and what it takes away on a red one, the washes the box's palette's.
 */

/** A diff: a row per line, as wide as its longest, so its wash spans it. */
export const DIFF_CLASS =
  'w-max min-w-full py-2 font-mono text-[13px] leading-[1.375rem]';

/** One row of a diff, by what it is. */
export const ROW_CLASSES = {
  context: 'flex',
  added: 'flex bg-(--code-added)',
  removed: 'flex bg-(--code-removed)',
} as const;

/** A row's number, its line in the file: faint, a column of one width. */
export const NUMBER_CLASS =
  'w-[calc(var(--digits)*1ch+1.5rem)] shrink-0 ps-3 pe-3 text-end text-muted-foreground/60 tabular-nums select-none';

/** A row's mark: + for added, − for removed. */
export const SIGN_CLASSES = {
  context: 'w-4 shrink-0 select-none',
  added: 'w-4 shrink-0 text-(--code-tag) select-none',
  removed: 'w-4 shrink-0 text-(--code-invalid) select-none',
} as const;

/** A row's text. */
export const TEXT_CLASS = 'pe-6 whitespace-pre';

/** Where unchanged lines are left out, between two hunks. */
export const GAP_CLASS =
  'flex py-1 ps-3 font-sans text-caption text-muted-foreground select-none';
