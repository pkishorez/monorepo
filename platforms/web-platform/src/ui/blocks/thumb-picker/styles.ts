import { cn } from '../../foundations/index.ts';
import { DIM } from '../../shared/index.ts';

/*
 * Every class the Thumb Picker draws with. It is one layer over the whole
 * screen, in the browser's top layer so nothing covers it, and none of it
 * takes a press: the fingers that drive it are read by the Gesture Zone
 * under it. The page behind is dimmed and blurred as under any popup.
 */

/** The layer over the screen: the browser's popover styles undone. */
export const LAYER_CLASS =
  'pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 text-popover-foreground';

/** The dim and blur over the page. */
export const DIM_CLASS = cn('absolute inset-0', DIM);

/** Where the picker sits: centred, `TOP` below the top of the screen, clear of the thumbs. */
export const PLACE_CLASS =
  'absolute left-1/2 w-[min(15rem,calc(100vw-3rem))] -translate-x-1/2';

/** One list's card: the open one in front, those it came from behind it, each as tall as its list. */
export const CARD_CLASS =
  'absolute inset-x-0 top-0 origin-top overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-lg';

/** What dims a list behind the open one, as the page is dimmed behind the picker. */
export const VEIL_CLASS = 'pointer-events-none absolute inset-0 bg-background';

/** The window a list's rows move in, faded at an end that hides more. */
export const WINDOW_CLASS = 'relative overflow-hidden';

/** A row. */
export const ROW_CLASS =
  'relative flex h-8 items-center gap-2 px-2.5 text-label [&_svg]:relative [&_svg]:size-3.5 [&_svg]:shrink-0';

/** The wash on the marked row, which springs from row to row; fainter on a list behind. */
export const MARK_CLASS =
  'absolute inset-x-0 top-0 h-8 rounded-lg bg-foreground/8 transition-colors duration-150 data-behind:bg-foreground/5';

/** The dot beside where the swipe began. */
export const HERE_CLASS =
  'relative size-1.5 shrink-0 rounded-full bg-muted-foreground';

/** The line of what each way does, at the foot of the screen. */
export const LEGEND_CLASS =
  'absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex justify-center';

export const LEGEND_PILL_CLASS =
  'flex items-center gap-3 rounded-full border border-border bg-popover/90 px-3 py-1 text-caption text-muted-foreground shadow-lg [&_svg]:size-3.5';
