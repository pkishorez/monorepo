import { cn } from '../../foundations/index.ts';
import {
  ACTIONS,
  DIM,
  DIM_FADE,
  SHEET,
  SHEET_BODY,
  SHEET_GRIP,
} from '../../shared/index.ts';

/*
 * Every class Dialog draws with. It has two shapes. As a dialog it is a
 * box in the middle of the screen, 16px from its edges on a phone and no
 * wider than 448px, and no taller than the screen above the keyboard:
 * what it holds beyond that scrolls inside it. As a drawer it is the
 * sheet Drawer draws, so the two look alike.
 *
 * Whichever shape, the content places its parts: 16px between them, the
 * description 8px under the title as parts of one thing, and the buttons
 * 24px below what is above them.
 *
 * Motion: the box fades and grows from 96% in 250ms on `ease-out`, and
 * leaves in 200ms; the dim fades with it. Under reduced motion only
 * opacity changes. A sheet is moved by UI SDK, following the finger, and
 * its dim fades as it moves, so neither sets a transition here.
 */

// The same parts sit in the box and in the sheet, where UI SDK names the
// description after its drawer.
const PARTS =
  '[&>[data-slot=dialog-actions]]:mt-2 [&>[data-slot=dialog-description]]:-mt-2 [&>[data-slot=drawer-description]]:-mt-2';

/**
 * What holds the dialog and its dim: no box of its own, only the mark
 * that keeps a touch on the full-screen layer UI SDK moves a sheet in
 * from any Gesture Zone around. The dialog and its dim carry the mark
 * too, as UI SDK may put them elsewhere in the page.
 */
export const LAYER_CLASS = 'contents';

/**
 * The dim behind the box, fading with it. A finger dragged on it moves
 * nothing: iOS can still scroll a page whose overflow is hidden, so the
 * dim takes no pan of its own.
 */
export const BACKDROP_CLASS = cn(
  'fixed inset-0 touch-none',
  DIM,
  DIM_FADE,
  'duration-250 ease-out',
  'data-starting-style:opacity-0 data-starting-style:backdrop-blur-[0px] data-ending-style:opacity-0 data-ending-style:backdrop-blur-[0px] data-ending-style:duration-200',
);

/**
 * The dim behind the sheet. UI SDK sets how opaque it is as the sheet
 * moves, which fades its blur with it, so it has no fade of its own.
 */
export const SHEET_BACKDROP_CLASS = cn('fixed inset-0', DIM);

/** The box in the middle of the screen. */
export const CONTENT_CLASS = cn(
  'fixed inset-x-0 top-0 bottom-(--keyboard-inset,0px) m-auto flex h-fit max-h-[calc(100dvh-var(--keyboard-inset,0px)-2rem)] w-[calc(100vw-2rem)] max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-6 text-popover-foreground shadow-lg outline-none',
  '[--surface:var(--popover)] [--surface-gutter:1.5rem] [--surface-pad:1rem] [--surface-top:-0.5rem]',
  'transition-[opacity,scale] duration-250 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-200',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
  PARTS,
);

/**
 * The same box on a phone, for a dialog that is typed in: hung from the
 * top of the screen and as tall as what it holds. While a field in it has
 * focus it ends 56% of the way down: an iPhone's keyboard, its bar and its
 * suggestions leave at least that in a Connect app, over the Hub's tabs.
 * `--safe-*` is what the Hub says is left of the edges inside its frame.
 */
export const TOP_CLASS = cn(
  CONTENT_CLASS,
  'max-sm:pointer-coarse:top-[max(1rem,var(--safe-top,env(safe-area-inset-top)))] max-sm:pointer-coarse:bottom-auto max-sm:pointer-coarse:my-0',
  'max-sm:pointer-coarse:max-h-[calc(100dvh-max(1rem,var(--safe-top,env(safe-area-inset-top)))-max(1rem,var(--safe-bottom,env(safe-area-inset-bottom))))]',
  'max-sm:pointer-coarse:data-typing:max-h-[calc(56svh-max(1rem,var(--safe-top,env(safe-area-inset-top))))]',
);

/** The sheet from the bottom, when it shows as a drawer. */
export const SHEET_CLASS = SHEET;

/** What the sheet holds, placed as the box places it, scrolling inside it. */
export const SHEET_BODY_CLASS = cn(SHEET_BODY, PARTS);

/** The bar at the sheet's top, drawn only when it shows as a drawer. */
export const GRIP_CLASS = SHEET_GRIP;

/**
 * The empty space over the sheet, as a part of the sheet that draws
 * nothing: a screen's height above its top edge and as wide as the
 * screen, moving with it. UI SDK moves the sheet only from a touch that
 * lands in it, so this is what lets a swipe down anywhere above the sheet
 * move it too.
 */
export const ABOVE_CLASS =
  'absolute -inset-x-[100vw] bottom-full h-dvh cursor-default';

/** What the dialog is about, in `lede`: "Edit profile". */
export const TITLE_CLASS = 'text-lede';

/** More about it, under the title. */
export const DESCRIPTION_CLASS = 'text-body text-muted-foreground';

/**
 * The title and the main button beside it, held at the top of the box as
 * the rest scrolls under, so the button is in sight while a keyboard is up.
 */
export const BAR_CLASS =
  'sticky -top-6 z-sticky -mx-6 -mt-6 flex items-center justify-between gap-3 bg-popover px-6 pt-6 pb-2';

/** The buttons that end it. */
export const ACTIONS_CLASS = ACTIONS;
