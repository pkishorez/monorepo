/*
 * How a page draws: its header, the one element that scrolls, and an
 * optional dock at its foot. Its content sizes from the page, not the
 * viewport: it is the `page` container.
 */

/** The page: a column that fills its box, the `page` container. */
export const PAGE_CLASS =
  '@container/page flex h-full min-h-0 flex-col bg-background text-foreground';

/** Its action in the header from `md`, its reason beside it. */
export const BAR_ACTION_CLASS = 'flex items-center gap-3 pr-1';
/** The reason, once the page has room for one. */
export const BAR_ACTION_REASON_CLASS =
  'sr-only max-w-72 truncate text-caption text-muted-foreground @2xl/page:not-sr-only';

/** The scroller: it alone scrolls, and never hands a scroll on. */
export const SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]';

/** The column inside it: 768px at most, centered, on the 16px gutter, 32px on a wide page. */
export const CONTENT_CLASS =
  '[--surface-gutter:1rem] [--surface-pad:0.5rem] [--surface-top:0.5rem] mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pb-6 pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';

/** Room under the content for the home indicator, when no dock takes it. */
export const CONTENT_BOTTOM_CLASS =
  'pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))]';

/** A page whose content lays itself out: it fills what is left, and scrolls itself. */
export const FILL_CLASS = 'flex min-h-0 flex-1 flex-col';

/** The dock: the page's one primary action, at its foot, over the home indicator. */
export const DOCK_CLASS =
  'relative shrink-0 border-t-(length:--hairline) border-border bg-background pt-2.5 pb-[calc(0.625rem+var(--safe-bottom,env(safe-area-inset-bottom)))]';
export const DOCK_INNER_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-2 pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';
export const DOCK_REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

/** Where a `bar` Dock moves to the header, as a column beside a sidebar does. */
export const WIDE = '(min-width: 48rem)';
