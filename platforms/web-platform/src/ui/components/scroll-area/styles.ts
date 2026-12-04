import { cn } from '../../foundations/index.ts';

/*
 * Every class ScrollArea draws with. UI SDK places the scrollbars over
 * the viewport's edges, sizes the thumb and moves it; this gives the
 * scrollbars their thickness and the thumb its look. A scrollbar shows
 * while the pointer is over the area or it scrolls, fading in 150ms like
 * a hover, and lets presses through while hidden. On touch it shows only
 * while a finger scrolls, as a phone's own does.
 */

/** What holds it all. Whatever holds the area gives it its size. */
export const ROOT_CLASS = 'flex min-h-0 min-w-0 flex-col';

/**
 * The viewport, the element that scrolls: as large as the area, and its
 * scroll stays inside it rather than moving the page at either end.
 */
export const VIEWPORT_CLASS =
  'size-full min-h-0 flex-1 overscroll-contain rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

/** A scrollbar: 10px of track, its thumb 6px inside it. */
export const SCROLLBAR_CLASS = cn(
  'flex touch-none p-0.5 select-none',
  'opacity-0 transition-opacity duration-150 ease-out data-visible:opacity-100',
  'data-[orientation=vertical]:w-2.5 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col',
);

/** The thumb, faint until it is pointed at or dragged. */
export const THUMB_CLASS = cn(
  'rounded-full bg-muted-foreground/40 transition-colors duration-150',
  'hover:bg-muted-foreground/60 data-dragging:bg-muted-foreground/60',
  'data-[orientation=vertical]:w-full data-[orientation=horizontal]:h-full',
);
