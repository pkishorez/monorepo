import { cn } from '../../foundations/index.ts';
import { ITEM, POPUP } from '../../shared/index.ts';

export const CONTENT_CLASS = POPUP;

export const ITEM_CLASS = cn(
  ITEM,
  'data-destructive:text-destructive data-destructive:data-highlighted:bg-destructive/10 data-destructive:data-highlighted:text-destructive',
  '[&_[data-slot=menu-shortcut]]:ms-auto [&_[data-slot=menu-shortcut]]:hidden [&_[data-slot=menu-shortcut]]:ps-4 [&_[data-slot=menu-shortcut]]:text-caption [&_[data-slot=menu-shortcut]]:text-muted-foreground pointer-fine:[&_[data-slot=menu-shortcut]]:inline',
);

export const CHECK_ITEM_CLASS = ITEM;

export const INDICATOR_CLASS =
  'ms-auto flex size-4 items-center justify-center';

export const DOT_CLASS = 'size-2 rounded-full bg-current';

export const SUB_TRIGGER_CLASS = cn(
  ITEM,
  'group/sub data-open:bg-foreground/5',
);

export const SUB_ARROW_CLASS = 'ms-auto text-muted-foreground rtl:-scale-x-100';

export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';
