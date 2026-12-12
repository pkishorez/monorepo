export const DIFF_CLASS =
  'w-max min-w-full py-2 font-mono text-[13px] leading-[1.375rem]';

export const ROW_CLASSES = {
  context: 'flex',
  added: 'flex bg-(--code-added)',
  removed: 'flex bg-(--code-removed)',
} as const;

export const NUMBER_CLASS =
  'w-[calc(var(--digits)*1ch+1.5rem)] shrink-0 ps-3 pe-3 text-end text-muted-foreground/60 tabular-nums select-none';

export const SIGN_CLASSES = {
  context: 'w-4 shrink-0 select-none',
  added: 'w-4 shrink-0 text-(--code-tag) select-none',
  removed: 'w-4 shrink-0 text-(--code-invalid) select-none',
} as const;

export const TEXT_CLASS = 'pe-6 whitespace-pre';

export const GAP_CLASS =
  'flex py-1 ps-3 font-sans text-caption text-muted-foreground select-none';
