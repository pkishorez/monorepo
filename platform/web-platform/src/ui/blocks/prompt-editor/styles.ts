import { cn } from '../../foundations/index.ts';
import { ITEM } from '../../components/shared/index.ts';

export const HOST_CLASS =
  'relative flex min-h-control min-w-0 flex-col rounded-sheet text-body text-foreground [--prompt-x:0.75rem] [--prompt-y:0.625rem] pointer-fine:[--prompt-x:0.625rem] pointer-fine:[--prompt-y:0.375rem] data-dropping:bg-foreground/5';

export const PICKER_CLASS =
  'absolute -inset-x-px bottom-[calc(100%+0.5rem+1px)] z-overlay flex max-h-[min(20rem,var(--picker-room,20rem))] flex-col overflow-hidden rounded-surface border border-border bg-popover text-popover-foreground shadow-popup outline-none';

export const LIST_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1';

export const HEAD_CLASS =
  'flex h-11 shrink-0 items-center gap-2 pr-1 pl-3 pointer-fine:h-9 pointer-fine:pl-2.5';
export const TITLE_CLASS = 'text-label text-foreground';
export const COUNT_CLASS =
  'rounded-full bg-foreground/7 px-1.5 text-caption text-muted-foreground tabular-nums';

export const MINIMIZE_CLASS = cn(
  'ml-auto grid size-11 shrink-0 place-items-center rounded-control text-muted-foreground outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'focus-visible:ring-2 focus-visible:ring-ring hover:bg-foreground/5 hover:text-foreground active:bg-foreground/7',
  '[&_svg]:size-4 pointer-fine:size-7',
);
export const BAR_CHEVRON_CLASS =
  'ml-auto grid size-11 shrink-0 place-items-center text-muted-foreground [&_svg]:size-4 pointer-fine:size-7';

export const BAR_CLASS = cn(
  'absolute -inset-x-px bottom-[calc(100%+0.5rem+1px)] z-overlay block rounded-surface border border-border bg-popover text-left text-popover-foreground shadow-popup outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'focus-visible:ring-2 focus-visible:ring-ring active:bg-muted',
);

export const GROUP_LABEL_CLASS =
  'px-2 pt-3 pb-1 text-caption font-medium text-muted-foreground first:pt-1';

export const CHOICE_CLASS = cn(
  ITEM,
  'flex-col items-stretch justify-center gap-0 py-1.5',
);
export const CHOICE_NAME_CLASS = 'truncate';
export const CHOICE_MARK_CLASS = 'text-muted-foreground';
export const CHOICE_DESCRIPTION_CLASS =
  'truncate text-caption text-muted-foreground';

export const EMPTY_CLASS =
  'px-3 pt-1 pb-3 text-caption text-muted-foreground pointer-fine:px-2.5';

export const HIDDEN_CLASS = 'sr-only';
