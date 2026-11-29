import { cn } from '../../foundations/index.ts';

/*
 * Every class Toast draws with. UI SDK measures the stack and sets what
 * it needs as CSS variables and data attributes; these classes read them.
 *
 * Placement follows the width, like any layout. On a phone the region
 * spans the screen, 16px from its edges and above the home bar and the
 * keyboard, so a toast sits at the bottom center, within thumb reach.
 * Where there is room, it is a 384px column at the bottom right.
 *
 * Motion: a toast enters in 200ms on `ease-out`, rising from below and
 * fading in, and leaves in 150ms on `ease-in`, fading out, and carrying on
 * the way it was swiped. The stack moves on the entrance's timing. Under
 * reduced motion only opacity changes: toasts fade in and out, and
 * anything else jumps. A toast swipes away toward the bottom or the right.
 */

/** The fixed region the stack sits in: a column, as high as its front toast. */
export const REGION_CLASS = cn(
  'start-[env(safe-area-inset-left,0px)] end-[env(safe-area-inset-right,0px)] mx-4 mb-4',
  'sm:start-auto sm:w-sm',
  'h-(--toast-front-height) data-expanded:h-[calc(var(--toast-stack-height)_+_(var(--toast-count)_-_1)_*_var(--spacing)_*_2)]',
  // Its own stacking context, so the toasts' order stays inside it.
  'isolate outline-none',
);

// Each toast sits at the bottom of the region. Collapsed, the ones behind
// the front toast are clipped to its height, peek out 8px each and shrink
// 5% each; expanded, each stands above the ones in front of it, 8px apart.
// `--y` and `--x` are where the stack puts it; the swipe adds to them.
const STACK = cn(
  'absolute inset-x-0 bottom-0 z-stack [--stack-index:var(--toast-index)] h-(--toast-height) overflow-hidden select-none',
  '[--y:calc(var(--toast-index)_*_var(--spacing)_*_-2)] [scale:calc(1_-_var(--toast-index)_*_0.05)]',
  '[translate:calc(var(--x,0px)_+_var(--toast-swipe-x,0px))_calc(var(--y)_+_var(--toast-swipe-y,0px))]',
  'not-data-front:not-data-expanded:h-(--toast-front-height)',
  'data-expanded:[--y:calc(-1_*_(var(--toast-offset)_+_var(--toast-index)_*_var(--spacing)_*_2))] data-expanded:[scale:1]',
);

const MOTION = cn(
  'transition-[translate,scale,opacity,height] duration-200 ease-out',
  'data-starting-style:opacity-0 data-starting-style:transition-none data-front:data-starting-style:[--y:100%]',
  'data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'data-[swipe-direction=down]:data-ending-style:[--y:100%] data-[swipe-direction=right]:data-ending-style:[--x:100%] data-[swipe-direction=left]:data-ending-style:[--x:-100%]',
  'data-swiping:transition-none',
  'motion-reduce:transition-opacity',
);

const SURFACE =
  'flex items-center gap-3 rounded-xl border border-border bg-popover py-3 ps-4 pe-2 text-popover-foreground shadow-lg pointer-fine:py-2 data-[type=error]:border-destructive/30';

/** One toast: its surface, its place in the stack, and how it moves. */
export const TOAST_CLASS = cn(STACK, MOTION, SURFACE);

/** The title and the description, one above the other, taking the room left. */
export const TEXT_CLASS = 'flex min-w-0 flex-1 flex-col gap-0.5 py-1';

/** What happened: "Changes saved". */
export const TITLE_CLASS = 'text-label';

/** More detail, under the title. */
export const DESCRIPTION_CLASS = 'text-caption text-muted-foreground';

/** The icon that says what the toast is about, before its text. */
export const ICON_CLASS = 'size-4 shrink-0';

/** An error's icon, in the destructive color. */
export const ERROR_ICON_CLASS = 'text-destructive';
