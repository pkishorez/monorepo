import { cn } from '../../foundations/index.ts';

/*
 * Every class Gallery draws with itself; the viewer's are its own. On
 * the page, an item draws nothing of its own but the zoom cursor and its
 * focus ring, and while the gallery shows it, it leaves its place empty,
 * so what flies out of it and back reads as the item itself. Over the
 * page, the gallery is a dialog with no box, the whole screen its own.
 */

/** The item on the page; gone from it, but holding its place, while the gallery shows it. */
export const ITEM_CLASS = cn(
  'cursor-zoom-in [-webkit-tap-highlight-color:transparent]',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'data-shown:invisible',
);

/** The dialog the gallery is: the whole screen, with no box of its own. */
export const DIALOG_CLASS =
  'fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground outline-none';

/** Where its touches are its own: none reach the page, and none zoom it. */
export const ZONE_CLASS =
  'absolute inset-0 touch-none overflow-hidden select-none';
