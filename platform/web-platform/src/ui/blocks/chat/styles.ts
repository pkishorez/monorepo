export const USER_CLASS =
  'ml-auto w-fit max-w-[min(85%,36rem)] rounded-3xl bg-foreground/7 px-4 py-2.5 text-body text-pretty wrap-anywhere whitespace-pre-wrap @xl/transcript:px-5 @xl/transcript:py-3';

export const REPLY_CLASS = 'flex max-w-[44rem] min-w-0 flex-col gap-3';

export const ACTIONS_CLASS = 'flex items-center gap-1';

export const WRITING_CLASS = 'flex h-6 items-center gap-1';
export const WRITING_DOT_CLASS =
  'size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse';

export const ACTIVITY_TIME_CLASS = 'shrink-0 tabular-nums';

export const WRITING_STAGGER_MS = 160;

export const ACTIVITY_CLASS =
  'flex h-6 min-w-0 items-center gap-2 text-label text-muted-foreground';
export const ACTIVITY_DOT_CLASS =
  'size-1.5 shrink-0 rounded-full bg-muted-foreground motion-safe:animate-pulse';

export const COMPOSER_CLASS =
  "relative shrink-0 bg-background pt-2 pb-[calc(0.5rem+var(--safe-bottom))] @container/composer before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-3 before:bg-linear-to-t before:from-background before:to-transparent before:content-['']";

export const COMPOSER_COLUMN_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-1.5 pr-[max(1rem,var(--safe-right))] pl-[max(1rem,var(--safe-left))] @3xl/composer:px-8';

export const BOX_CLASS =
  'group/box relative flex rounded-3xl border border-input bg-background p-1.5 transition-[border-color] duration-150 ease-out focus-within:border-ring has-[textarea:disabled]:bg-muted/40';
export const BOX_ROW_CLASS = 'items-end gap-1';
export const BOX_STACK_CLASS = 'flex-col gap-1.5';

export const EMPTY_SEND_CLASS =
  'group-has-[textarea:placeholder-shown]/box:bg-muted group-has-[textarea:placeholder-shown]/box:text-muted-foreground';

export const ATTACHMENTS_CLASS = 'flex flex-wrap gap-1.5 px-1.5 pt-1.5';

export const EDITOR_CLASS = 'flex min-w-0 flex-1 flex-col';

export const FOOT_CLASS = 'flex items-end gap-1';
export const CHIPS_CLASS = 'flex min-w-0 flex-1 flex-wrap items-center gap-1';

export const REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

export const TEXTAREA_CLASS =
  'max-h-48 min-h-control w-full resize-none bg-transparent px-3 py-2.5 text-body text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground disabled:cursor-not-allowed pointer-fine:px-2.5 pointer-fine:py-1.5';
