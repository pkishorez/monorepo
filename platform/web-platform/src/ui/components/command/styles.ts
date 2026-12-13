import { cn } from '../../foundations/index.ts';
import { ITEM } from '../shared/index.ts';

export const COMMAND_CLASS =
  'flex w-full min-w-0 flex-col overflow-hidden rounded-surface border border-border bg-popover text-popover-foreground';

export const INPUT_ROW_CLASS =
  'flex shrink-0 items-center gap-2 border-b border-border px-3 text-muted-foreground pointer-fine:px-2.5 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

export const INPUT_CLASS =
  'h-control min-w-0 flex-1 bg-transparent text-control text-foreground outline-none placeholder:text-muted-foreground';

export const LIST_AREA_CLASS = cn(
  'max-h-[min(20rem,50dvh)]',
  '[--fade:1.5rem]',
  '[&[data-overflow-y]:not([data-at-y-start])]:[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade))]',
  '[&[data-overflow-y]:not([data-at-y-end])]:[mask-image:linear-gradient(to_bottom,black_calc(100%-var(--fade)),transparent)]',
  '[&[data-overflow-y]:not([data-at-y-start]):not([data-at-y-end])]:[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade),black_calc(100%-var(--fade)),transparent)]',
);

export const LIST_CLASS = 'touch-pan-y scroll-py-2 px-1.5 py-2';

export const EMPTY_CLASS =
  'hidden px-3 py-6 text-center text-control text-muted-foreground data-empty:block data-loading:block';

export const GROUP_CLASS = 'flex flex-col';

export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

export const ITEM_CLASS = cn(
  ITEM,
  'data-pending:cursor-progress data-pending:opacity-60',
);

export const ITEM_TEXT_CLASS =
  'min-w-0 truncate [&_mark]:bg-transparent [&_mark]:font-semibold [&_mark]:text-current';

export const SHORTCUT_CLASS = 'ms-auto hidden pointer-fine:inline-flex';

export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';

export const DIALOG_CLASS = cn(
  'mt-[12dvh] mb-auto max-w-lg touch-none gap-0 overflow-hidden p-0',
  '[&>[data-slot=command]]:rounded-none [&>[data-slot=command]]:border-0 [&>[data-slot=command]]:bg-transparent',
);

export const HIDDEN_CLASS = 'sr-only';
