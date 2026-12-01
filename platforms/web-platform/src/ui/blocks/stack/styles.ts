/*
 * How a stack of screens draws: the two layers, the screen's bar, its
 * large title, its scroller and its dock. Below `lg` the layers lie one
 * over another; from `lg` (WIDE) they stand side by side, a column and
 * the main area, and what only a phone needs is undone with `lg:`.
 * Tailwind needs every class written out, so each lives here whole.
 */

/** The stack: as tall as the screen the browser shows (inside a Shell, as tall as it), holding its layers. */
export const STACK_CLASS =
  'relative isolate h-dvh w-full overflow-hidden lg:flex';

/**
 * One layer, the top screen or the one below it, filling the stack. From
 * WIDE it stands in a row instead, still, flat and in place.
 */
export const LAYER_CLASS =
  'absolute inset-0 isolate overflow-hidden bg-background will-change-transform lg:static lg:inset-auto lg:flex lg:min-w-0 lg:transform-none! lg:shadow-none! lg:will-change-auto';

/** A layer that never fades in from WIDE: the one below, and the one ahead. The top one may, to show a move. */
export const STILL_LAYER_CLASS = 'lg:opacity-100!';

/** From WIDE: a layer holding a column, as wide as it; the top one holding a main screen, the rest; one not drawn. */
export const COLUMN_LAYER_CLASS = 'lg:flex-none';
export const MAIN_LAYER_CLASS = 'lg:flex-1';
export const HIDDEN_LAYER_CLASS = 'lg:hidden';

/** Where a screen leaving slides off from, as a copy: nothing from WIDE, where nothing slides. */
export const LEAVING_CLASS = 'contents lg:hidden';

/** From WIDE, what fills the main area while a column is on top. */
export const EMPTY_CLASS =
  'hidden min-w-0 flex-1 flex-col items-center justify-center lg:data-[on]:flex';

/**
 * The black over the screen below, as dark as `--underlay-dim` (0.1 unless
 * the app says) while the top screen covers it, and gone as it leaves.
 */
export const DIM_CLASS =
  'pointer-events-none absolute inset-0 z-sticky bg-[oklch(0_0_0/var(--underlay-dim,0.1))] lg:hidden';

/**
 * A screen: its bar, its scroller, then its dock. Its content sizes from
 * the screen, not the viewport: it is the `screen` container.
 */
export const SCREEN_CLASS =
  '@container/screen flex h-full min-h-0 flex-col bg-background text-foreground';

/** From WIDE, a column screen: 320px, 360px from 1280px, with a hairline on its right. */
export const COLUMN_SCREEN_CLASS =
  'lg:w-80 lg:flex-none lg:border-r-(length:--hairline) lg:border-border xl:w-90';

/** From WIDE, a main screen: the rest of the row. */
export const MAIN_SCREEN_CLASS = 'lg:min-w-0 lg:flex-1';

/** The bar: solid, under the notch, with a hairline that shows once something scrolls under it. */
export const BAR_CLASS =
  "relative z-sticky shrink-0 bg-background pt-[env(safe-area-inset-top)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-[under]:after:opacity-100";

/**
 * Its row: start, title, end. The sides share what the title leaves, so a
 * short title stays centered; a long one gives way first, so the back
 * button and the end buttons are never cut, and neither is a hidden title
 * waiting for the large one to scroll away. It is the content's own
 * frame, `max-w-3xl`, padded by the gutter less the 12px each edge button
 * brings, so the back chevron's point and an end icon's edge land on the
 * gutter. From WIDE it is a row: the title left, then the end, then the
 * dock.
 */
export const BAR_ROW_CLASS =
  'mx-auto grid h-13 w-full max-w-3xl grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))] @3xl/screen:px-5 lg:flex';

export const BAR_START_CLASS = 'flex min-w-0 items-center justify-start';
export const BAR_END_CLASS = 'flex min-w-0 items-center justify-end';

/** From WIDE, what pushes the end and the dock to the right of the row. */
export const BAR_SPACER_CLASS = 'hidden lg:block lg:flex-1';

/** The title in the bar, faded in once the large title has scrolled under it; from WIDE, on the left, on the gutter. */
export const BAR_TITLE_CLASS =
  'flex min-w-0 flex-col items-center text-center transition-opacity duration-150 ease-out motion-reduce:transition-none lg:shrink lg:items-start lg:pl-3 lg:text-left';
/** A column's title: always seen. */
export const COLUMN_TITLE_CLASS = 'lg:opacity-100!';
export const BAR_TITLE_TEXT_CLASS = 'max-w-full truncate text-bar';
export const BAR_SUBTITLE_CLASS =
  'max-w-full truncate text-[12px] leading-4 text-muted-foreground';

/** From WIDE, what a column draws none of: the bar's start, and the large title. */
export const COLUMN_HIDDEN_CLASS = 'lg:hidden';

/** The scroller: it alone scrolls, and never hands a scroll on to the page. */
export const SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]';

/**
 * The column inside it: 768px at most, centered, with the gutter: 16px
 * below a 48rem-wide screen, 32px from it. From WIDE no dock sits under
 * it, so it keeps the home indicator's room itself.
 */
export const CONTENT_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pb-6 pl-[max(1rem,env(safe-area-inset-left))] @3xl/screen:px-8 lg:pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** Room under the content for the home indicator, when no dock takes it. */
export const CONTENT_BOTTOM_CLASS =
  'pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** A screen whose content lays itself out: it fills what is left, and scrolls itself. */
export const FILL_CLASS = 'flex min-h-0 flex-1 flex-col';

/** The large title: one per screen, at the top of its content. */
export const LARGE_TITLE_CLASS = 'pt-1 text-screen text-balance';

/**
 * The back button: a chevron and where it goes, 44px tall under a mouse
 * too. With the row's 4px (or 20px) its padding puts the chevron's point
 * on the gutter; the `pointer-fine:` ones keep Button's denser size from
 * winning under a mouse.
 */
export const BACK_CLASS =
  'h-11 max-w-40 min-w-0 shrink justify-start gap-0 pr-3 pl-[5px] text-body font-normal text-foreground pointer-fine:pr-3 pointer-fine:pl-[5px] [&_svg]:size-5 [&>span:first-child]:min-w-0';

/** The dock: the screen's one primary action, over the home indicator. */
export const DOCK_CLASS =
  'relative shrink-0 border-t-(length:--hairline) border-border bg-background pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]';
/** Its inner row: the content's own frame, so its button's edges are the text's. Its children stretch. */
export const DOCK_INNER_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/screen:px-8';

/** Why the dock's action can't run, under it. */
export const DOCK_REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

/**
 * From WIDE, the dock at the header's end, last: its reason first, in two
 * lines at most, then its buttons at their own width. The 12px on its
 * right puts the button's edge on the gutter.
 */
export const DOCK_HEADER_CLASS = 'mr-3 ml-2 flex items-center gap-3';
export const DOCK_HEADER_REASON_CLASS =
  'line-clamp-2 max-w-64 text-right text-caption text-pretty text-muted-foreground';
export const DOCK_HEADER_ACTIONS_CLASS = 'flex items-center gap-2';

/** From WIDE in a column: the reason under the header, as a caption. */
export const DOCK_CAPTION_CLASS =
  'px-4 pb-2 text-caption text-pretty text-muted-foreground';

/** From WIDE, a dock that holds a field: a row at the top of the content, its children side by side, the reason under them. */
export const DOCK_TOP_CLASS = 'flex flex-col gap-2 pt-2 pb-4';
export const DOCK_TOP_ROW_CLASS = 'flex items-center gap-2';
export const DOCK_TOP_REASON_CLASS =
  'text-caption text-pretty text-muted-foreground';

/** How far, in % of its width, the screen below sits to the left while covered. */
export const UNDER_SHIFT = 25;

/** A push: the new screen slides in over 350ms on web-platform's `ease-out`. */
export const PUSH = { duration: 0.35, ease: [0.32, 0.72, 0, 1] } as const;

/** A pop from rest, as the system's back: the back swipe's own commit spring. */
export const POP = { type: 'spring', visualDuration: 0.28, bounce: 0 } as const;

/** Reduced motion: every slide becomes this crossfade. */
export const FADE = { duration: 0.15, ease: 'easeOut' } as const;

/** From WIDE, a move to a main screen: it fades in over 120ms, and nothing slides. */
export const WIDE_FADE = { duration: 0.12, ease: 'easeOut' } as const;

/**
 * From WIDE, a screen's own column beside it, a `StackAside`: as wide as
 * a column screen, its header as tall as the bar, its title on the
 * gutter, its list scrolling under it. Nothing below WIDE.
 */
export const ASIDE_CLASS =
  '@container/screen hidden w-80 flex-none flex-col border-r-(length:--hairline) border-border bg-background lg:flex xl:w-90';
export const ASIDE_HEADER_CLASS =
  'flex h-13 shrink-0 items-center gap-1 pr-1 pl-1';
export const ASIDE_TITLE_CLASS = 'min-w-0 flex-1 truncate pl-3 text-bar';
export const ASIDE_END_CLASS = 'flex shrink-0 items-center';
export const ASIDE_SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6';
