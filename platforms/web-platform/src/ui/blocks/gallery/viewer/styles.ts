import { cn } from '../../../foundations/index.ts';

/*
 * Every class the viewer draws with. It is the page's background colour
 * edge to edge, the item in the middle of the area it leaves free, 16px
 * from the sides under a thumb and 64px under a mouse, clear of the
 * notch and the home bar.
 *
 * The controls float over the item on pills of the background, so they
 * read over any picture: Reset and Close at the top right, the caption
 * and the count at the bottom, and, under a mouse, the arrows at the
 * sides. They fade together in 200ms on `ease-out`, and take no presses
 * while hidden. Everything else moves under a finger or by the spring.
 */

/** The gallery's own box inside it, which holds focus for the arrow keys. */
export const SCREEN_CLASS = 'absolute inset-0 outline-none';

/** The background behind the item, faded as the item is lifted away. */
export const BACKDROP_CLASS = 'absolute inset-0 bg-background';

/**
 * Behind the controls, the item and its neighbours: a click here shows
 * or hides the controls. Under a mouse, the cursor grabs while zoomed
 * and hides with the controls.
 */
export const STAGE_CLASS = cn(
  'absolute inset-0',
  'data-zoomed:cursor-grab data-dragging:cursor-grabbing',
  'pointer-fine:data-hidden:cursor-none',
);

/** The area an item is fitted in. */
export const AREA_CLASS = cn(
  'absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] bottom-[max(1rem,env(safe-area-inset-bottom))]',
  'pointer-fine:inset-16',
);

/** The row of items, slid sideways as a finger moves between them. */
export const TRACK_CLASS = 'absolute inset-0';

/** One item, at its base size, in the middle of the area. */
export const SLIDE_CLASS = 'absolute top-1/2 left-1/2';

/** The item itself, moved by its transform, and cut to its crop and corners. */
export const VIEW_CLASS = 'size-full origin-center';

/**
 * Where an item's view is drawn: a picture of it, to look at, never to
 * use, so what it holds takes no presses and no focus. Its one child
 * fills it, so a picture fills its box exactly.
 */
export const SLOT_CLASS =
  'pointer-events-none size-full [&>*]:m-0! [&>*]:size-full! [&>*]:max-w-none!';

const FADE = cn(
  'transition-opacity duration-200 ease-out motion-reduce:transition-none',
  'data-hidden:pointer-events-none data-hidden:opacity-0',
);

/** The pill behind a group of controls. */
const PILL = 'rounded-full bg-background/80 backdrop-blur-md';

/** Reset and Close, at the top right. */
export const TOP_CLASS = cn(
  'absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] flex gap-1 p-1',
  PILL,
  FADE,
);

/** The caption and the count, at the bottom. */
export const BOTTOM_CLASS = cn(
  'absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-col items-center gap-0.5 px-4 py-1.5 text-center',
  // Nothing to say, no caption and only one item: no pill.
  '[&:not(:has(>:not(:empty)))]:hidden',
  'rounded-2xl bg-background/80 backdrop-blur-md',
  FADE,
);

/** What the item says about itself, given as its `caption`. */
export const CAPTION_CLASS = 'text-body empty:hidden';

/** Which item it is: "2 of 5". */
export const COUNT_CLASS = 'text-caption text-muted-foreground tabular-nums';

/** The arrows to the item before and after, at the sides: under a mouse only, where no swipe is. */
const SIDE = cn(
  'absolute top-1/2 hidden -translate-y-1/2 pointer-fine:block',
  PILL,
  FADE,
);
export const PREVIOUS_CLASS = cn(SIDE, 'left-4');
export const NEXT_CLASS = cn(SIDE, 'right-4');

/** A control's button: round, on its pill. */
export const BUTTON_CLASS = 'rounded-full';
