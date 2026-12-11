import { cn } from '../foundations/index.ts';

/*
 * The surfaces more than one component draws: the box a value is typed
 * or picked in, the layer that floats above the page, a row in that
 * layer, and the sheet that rises from the bottom of the screen. Each is
 * sized by the density foundation: `h-control`, `min-h-item` and
 * `text-control` are a thumb's size on touch and shadcn's under a mouse,
 * on their own.
 */

/*
 * The wash on a row under the pointer: 5% of the text color over the
 * surface, so it is as faint in a dark theme as in a light one, with no
 * change of text color and nothing moving. Pressed and highlighted rows
 * take the same wash; the current one a step more, 8%. Every row, nav
 * link and menu item draws these numbers:
 *
 *   hover, press, highlight   bg-foreground/5
 *   current                   bg-foreground/8
 */

/**
 * The dim behind a popup that holds the page still: black at 50% over
 * the page blurred by 6px, so what is open reads as in front and the
 * page behind as set aside. Each component fades it in and out on its
 * own popup's timing, the blur coming in with the dark from sharp and
 * clear (`DIM_HIDDEN`), so it never pops.
 */
export const DIM =
  'bg-transparent bg-[linear-gradient(oklch(0_0_0/0.5),oklch(0_0_0/0.5))] backdrop-blur-[6px]';

/*
 * Why the dim's black is an image and not a background color: iOS 26
 * Safari colors its status bar and the strip under its toolbar from the
 * background color of a fixed element at the screen's edge, painted
 * solid. A dim drawn with `background-color` turns both bars black while
 * the page shows through it grey. Drawn as an image it gives Safari no
 * color to take, so the bars keep the page's own.
 */

/** The dim before it has come in, and as it leaves: clear and sharp. */
export const DIM_HIDDEN = 'opacity-0 backdrop-blur-[0px]';

/** What the dim's fade changes: how dark it is and how blurred. */
export const DIM_FADE = 'transition-[opacity,backdrop-filter]';

/**
 * The box an Input is typed in and a Select's value shows in: 44px and
 * 16px text on touch, 36px and 14px under a mouse.
 */
export const CONTROL = cn(
  'flex h-control w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-control pointer-fine:gap-1.5 pointer-fine:px-2.5',
  'transition-[color,background-color,border-color] duration-150 ease-out',
  'outline-none placeholder:text-muted-foreground',
  'focus-visible:border-ring focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring',
  'aria-invalid:border-destructive aria-invalid:outline-destructive data-invalid:border-destructive data-invalid:outline-destructive',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50',
);

/**
 * A layer floating above the page, such as a menu's or a select's list:
 * no taller than the room beside its trigger, scrolling inside itself
 * when it holds more. It scales and fades from its trigger.
 */
export const POPUP = cn(
  'flex max-h-(--available-height) min-w-48 flex-col overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none',
  'origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

/**
 * A row in a popup: a menu item, a select option or a command. 44px and
 * 16px text on touch, shadcn's 32px and 14px under a mouse.
 */
export const ITEM = cn(
  'relative flex min-h-item shrink-0 cursor-default items-center gap-2 rounded-lg px-3 text-control outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'data-highlighted:bg-foreground/5',
  'data-disabled:pointer-events-none data-disabled:opacity-50',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  'pointer-fine:gap-1.5 pointer-fine:px-2',
);

/**
 * A sheet that rises from the bottom of a phone and follows a finger:
 * how a Drawer shows, and a Dialog asked to be one there. UI SDK places
 * and moves it, pinned to the bottom edge; this is its size, surface and
 * corners. It is as tall as what it holds, never the whole screen, so the
 * page behind stays in sight above it. On a wide phone it is a column in
 * the middle. It clips nothing, so a part of it can reach over its edge;
 * what it holds goes in a SHEET_BODY, which scrolls. Its surface runs on
 * below its bottom edge, so pulled up past open, where it gives with
 * tension, no gap opens under it.
 */
export const SHEET =
  'relative mx-auto flex max-h-[calc(100dvh-3rem)] w-full max-w-lg flex-col rounded-t-2xl border border-b-0 border-border bg-popover pt-2 text-popover-foreground shadow-lg outline-none after:pointer-events-none after:absolute after:-inset-x-px after:top-[calc(100%-1px)] after:h-dvh after:border-x after:border-border after:bg-popover';

/**
 * What a sheet holds, under the bar at its top: 16px between its parts,
 * clear of the screen's sides and the home bar, and scrolling inside the
 * sheet when it is taller than the sheet may be.
 */
export const SHEET_BODY =
  '[--surface:var(--popover)] [--surface-gutter:1rem] [--surface-pad:1rem] flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,var(--safe-bottom,env(safe-area-inset-bottom)))]';

/** The small bar at a sheet's top that says it can be dragged. */
export const SHEET_GRIP =
  'mx-auto h-1 w-9 shrink-0 rounded-full bg-muted-foreground/40';

/**
 * The row of buttons that ends a dialog or a drawer: stacked full width
 * on a narrow screen, the primary one last and nearest the thumb; in a
 * row at the end where there is room.
 */
export const ACTIONS = 'flex flex-col gap-2 sm:flex-row sm:justify-end';
