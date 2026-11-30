/*
 * How a stack of screens draws: the two layers, the screen's bar, its
 * large title, its scroller and its dock. Tailwind needs every class
 * written out, so each lives here whole.
 */

/** The stack: as tall as the screen the browser shows, holding its layers. */
export const STACK_CLASS = 'relative isolate h-dvh w-full overflow-hidden';

/** One layer, the top screen or the one below it, filling the stack. */
export const LAYER_CLASS =
  'absolute inset-0 isolate overflow-hidden bg-background will-change-transform';

/**
 * The black over the screen below, as dark as `--underlay-dim` (0.1 unless
 * the app says) while the top screen covers it, and gone as it leaves.
 */
export const DIM_CLASS =
  'pointer-events-none absolute inset-0 z-sticky bg-[oklch(0_0_0/var(--underlay-dim,0.1))]';

/** A screen: its bar, its scroller, then its dock. */
export const SCREEN_CLASS =
  'flex h-full min-h-0 flex-col bg-background text-foreground';

/** The bar: solid, under the notch, with a hairline that shows once something scrolls under it. */
export const BAR_CLASS =
  "relative z-sticky shrink-0 bg-background pt-[env(safe-area-inset-top)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-[under]:after:opacity-100";

/** Its row: start, title, end; the sides at least 88px so the title stays centered. */
export const BAR_ROW_CLASS =
  'mx-auto grid h-13 w-full max-w-[752px] grid-cols-[minmax(88px,1fr)_minmax(0,auto)_minmax(88px,1fr)] items-center pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))]';

export const BAR_START_CLASS = 'flex min-w-0 items-center justify-start';
export const BAR_END_CLASS = 'flex min-w-0 items-center justify-end';

/** The title in the bar, faded in once the large title has scrolled under it. */
export const BAR_TITLE_CLASS =
  'flex min-w-0 flex-col items-center text-center transition-opacity duration-150 ease-out motion-reduce:transition-none';
export const BAR_TITLE_TEXT_CLASS =
  'max-w-full truncate text-[16px] leading-[22px] font-semibold';
export const BAR_SUBTITLE_CLASS =
  'max-w-full truncate text-[12px] leading-4 text-muted-foreground';

/** The scroller: it alone scrolls, and never hands a scroll on to the page. */
export const SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]';

/** The column inside it: 16px gutters, 768px at most, centered. */
export const CONTENT_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pb-6 pl-[max(1rem,env(safe-area-inset-left))]';

/** Room under the content for the home indicator, when no dock takes it. */
export const CONTENT_BOTTOM_CLASS =
  'pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** A screen whose content lays itself out: it fills what is left, and scrolls itself. */
export const FILL_CLASS = 'flex min-h-0 flex-1 flex-col';

/** The large title: one per screen, at the top of its content. */
export const LARGE_TITLE_CLASS =
  'pt-1 pb-1 text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-balance';

/** The back button: a chevron and where it goes, 44px tall. */
export const BACK_CLASS =
  'h-11 max-w-40 min-w-0 shrink justify-start gap-0.5 px-0 pr-3 pl-1.5 text-[16px] leading-[22px] font-normal text-foreground [&_svg]:size-5 [&>span:first-child]:min-w-0';

/** The dock: the screen's one primary action, over the home indicator. */
export const DOCK_CLASS =
  'relative shrink-0 border-t-(length:--hairline) border-border bg-background px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]';
export const DOCK_INNER_CLASS = 'mx-auto flex w-full max-w-172 flex-col gap-2';

/** Why the dock's action can't run, under it. */
export const DOCK_REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

/** How far, in % of its width, the screen below sits to the left while covered. */
export const UNDER_SHIFT = 25;

/** A push: the new screen slides in over 350ms on web-platform's `ease-out`. */
export const PUSH = { duration: 0.35, ease: [0.32, 0.72, 0, 1] } as const;

/** A pop from rest, as the system's back: the back swipe's own commit spring. */
export const POP = { type: 'spring', visualDuration: 0.28, bounce: 0 } as const;

/** Reduced motion: every slide becomes this crossfade. */
export const FADE = { duration: 0.15, ease: 'easeOut' } as const;
