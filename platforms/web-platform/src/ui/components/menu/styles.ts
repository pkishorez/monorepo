import { cn } from '../../foundations/index.ts';
import { ITEM, POPUP } from '../../shared/index.ts';

/*
 * Every class Menu draws with. The menu and its submenus are the layer
 * every popup shares, and each action is the row every list shares, so a
 * menu and a select's list look alike.
 */

/** The menu, and each submenu. */
export const CONTENT_CLASS = POPUP;

/**
 * An action. A destructive one is drawn in the destructive color; the
 * shortcut hint sits at the end, and only where a keyboard is likely.
 */
export const ITEM_CLASS = cn(
  ITEM,
  'data-destructive:text-destructive data-destructive:data-highlighted:bg-destructive/10 data-destructive:data-highlighted:text-destructive',
  '[&_[data-slot=menu-shortcut]]:ms-auto [&_[data-slot=menu-shortcut]]:hidden [&_[data-slot=menu-shortcut]]:ps-4 [&_[data-slot=menu-shortcut]]:text-caption [&_[data-slot=menu-shortcut]]:text-muted-foreground pointer-fine:[&_[data-slot=menu-shortcut]]:inline',
);

/** A checkbox or radio item, its mark at the end like a select's check. */
export const CHECK_ITEM_CLASS = ITEM;

/** The check of a checkbox item, or the dot of a radio item. */
export const INDICATOR_CLASS =
  'ms-auto flex size-4 items-center justify-center';

/** The dot a radio item shows while it is the group's value. */
export const DOT_CLASS = 'size-2 rounded-full bg-current';

/** An item that opens a submenu, marked while its submenu is open. */
export const SUB_TRIGGER_CLASS = cn(
  ITEM,
  'group/sub data-open:bg-accent data-open:text-accent-foreground',
);

/** The arrow at a submenu trigger's end, pointing the way it opens. */
export const SUB_ARROW_CLASS = 'ms-auto text-muted-foreground rtl:-scale-x-100';

/** The name over a group of items. */
export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

/** A line between items or groups. */
export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';
