/*
 * How the App Shell draws: the rail, the nested panel beside it, and the
 * page. Below `md` the rail and the panel are a drawer under the page,
 * which moves aside to show them; from `md` the three stand in a row.
 * Tailwind needs every class written out, so each lives here whole.
 */

/** From this width the rail, the nested panel and the page stand side by side: Tailwind's `md`. */
export const SIDE_BY_SIDE = '(min-width: 48rem)';

/** How much of a phone's width the drawer takes: all of it, the page moved wholly aside. */
export const DRAWER_SHARE = 1;

/** The frame: as tall as the screen the browser shows, the drawer and the page in it. */
export const FRAME_CLASS =
  'relative flex h-dvh w-full overflow-hidden bg-background text-foreground';

/**
 * The rail and the nested panel. Below `md`, a drawer pinned to the left
 * under the page, as wide as the page moves aside; from `md`, the first
 * two columns of the row.
 */
export const DRAWER_CLASS =
  'absolute inset-y-0 left-0 flex outline-none md:static md:w-auto! md:transform-none! md:opacity-100!';

/** The rail: one 44px icon per entry, those marked `end` at its foot. */
export const RAIL_CLASS =
  'flex w-16 shrink-0 flex-col items-center gap-1 overflow-y-auto overscroll-contain border-r-(length:--hairline) border-border pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)]';

/** What pushes the `end` entries to the rail's foot. */
export const RAIL_SPACER_CLASS = 'flex-1';

/**
 * An entry: its icon in a 44px rounded square, muted until it is the
 * current one, a faint wash under the pointer. Its label is for screen
 * readers and its `title`.
 */
export const ENTRY_CLASS =
  'relative flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors duration-150 ease-out outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground [&[data-dimmed]:not([aria-current=page])]:opacity-40 [&_svg]:size-5 [&_svg]:shrink-0';

/** The bar on the rail's left edge beside the current entry. */
export const ENTRY_MARK_CLASS =
  'pointer-events-none absolute top-1/2 -left-2.5 h-5 w-1 -translate-y-1/2 rounded-r-full bg-foreground';

/** A badge, such as a StatusDot, on the entry's top right corner. */
export const ENTRY_BADGE_CLASS = 'absolute top-1 right-1 flex';

/**
 * The nested panel: what the rail leaves of the drawer below `md`, 272px
 * from it. Its hairline beside the page only from `md`: below it the page's
 * own edge is the one line between them.
 */
export const PANEL_CLASS =
  'relative flex min-w-0 flex-1 flex-col overflow-hidden border-border md:w-68 md:flex-none md:border-r-(length:--hairline)';

/** The page: the rest of the row from `md`; below it, the whole screen, over the drawer. */
export const PAGE_AREA_CLASS =
  'absolute inset-0 flex min-w-0 origin-left flex-col overflow-hidden bg-background will-change-transform md:static md:flex-1 md:transform-none! md:rounded-none! md:shadow-none! md:will-change-auto';

/** Inside it, what holds still while the drawer is open. */
export const PAGE_INNER_CLASS = 'flex min-h-0 flex-1 flex-col';

/**
 * The black over the page while the drawer is open, as dark as `--drawer-dim`
 * (0.3 unless the app says) all the way open; tapping it shuts the drawer.
 * An image, not a background color, so iOS Safari never paints its bars
 * black from it.
 */
export const PAGE_DIM_CLASS =
  'absolute inset-0 z-overlay bg-[linear-gradient(oklch(0_0_0/var(--drawer-dim,0.3)),oklch(0_0_0/var(--drawer-dim,0.3)))] md:hidden';

/** How round the page's corners get with the drawer open, and how much it shrinks. */
export const PAGE_RADIUS = 24;
export const PAGE_SCALE = 0.04;

/** How the nested panel's contents swap as the current entry changes. */
export const SWAP_IN = { duration: 0.2, ease: [0.32, 0.72, 0, 1] } as const;
export const SWAP_OUT = {
  duration: 0.12,
  ease: [0.55, 0.055, 0.675, 0.19],
} as const;
export const SWAP_SHIFT = 8;

/** How a page fades in as it is opened. */
export const PAGE_FADE = { duration: 0.15, ease: 'easeOut' } as const;

/** The spring the current marks slide between rows on. */
export const MARK_SPRING = {
  type: 'spring',
  visualDuration: 0.15,
  bounce: 0,
} as const;

/** The nested panel's header: its title on the 16px gutter, buttons at its end, 52px as a page's bar. */
export const NESTED_HEADER_CLASS =
  'flex h-13 shrink-0 items-center gap-1 pr-1 pl-4 box-content pt-[env(safe-area-inset-top)]';
export const NESTED_TITLE_CLASS = 'min-w-0 flex-1 truncate text-bar';
export const NESTED_END_CLASS = 'flex shrink-0 items-center';

/** Where its rows scroll, under the header. */
export const NESTED_SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** Rows still loading. */
export const NESTED_LOADING_CLASS = 'flex flex-col gap-3 px-2 pt-2';

/** A group: its title, then its rows; 16px above it unless it comes first. */
export const GROUP_CLASS = 'flex flex-col pt-4 first:pt-1';

/** A group's title: a quiet label over its rows. */
export const GROUP_TITLE_CLASS =
  'relative flex h-8 min-w-0 items-center gap-2 rounded-md px-2 text-caption font-medium text-muted-foreground';

/**
 * The title of a group with a page of its own: a row as tall as its rows,
 * in the foreground, their parent. The current one's wash slides to it as
 * to a row. No wash on hover, so it never stacks with the sliding one.
 */
export const GROUP_LINK_CLASS =
  'relative flex h-item min-w-0 items-center gap-2.5 rounded-md px-2 text-control font-medium text-foreground outline-none transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export const GROUP_LINK_LABEL_CLASS =
  'relative flex min-w-0 flex-1 items-center gap-2.5';

/** Under such a title, its rows: stepped in, a hairline down from its StatusDot. */
export const GROUP_ROWS_CLASS =
  'ml-3 flex flex-col border-l-(length:--hairline) border-border pl-1.5';

/**
 * A row: `h-item`, 44px under a thumb and 32px under a mouse, a start such
 * as a StatusDot, its label, and an end such as a time. Its text brightens
 * under the pointer, with no wash, so hover never stacks with the current
 * one's wash, which slides to it from the one before.
 */
export const ITEM_CLASS =
  'relative flex h-item min-w-0 items-center gap-2.5 rounded-md px-2 text-control text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground';
export const ITEM_LABEL_CLASS = 'relative min-w-0 flex-1 truncate';
export const ITEM_SIDE_CLASS =
  'relative flex shrink-0 items-center text-caption text-muted-foreground tabular-nums';

/** The wash under the current row and the current entry. */
export const CURRENT_WASH_CLASS =
  'pointer-events-none absolute inset-0 rounded-md bg-foreground/8';

/** A quiet line in the panel: why it lists nothing, or what it waits for. */
export const NOTE_CLASS =
  'px-2 py-2 text-caption text-pretty text-muted-foreground';

/**
 * A page: its bar, its scroller, then its dock. Its content sizes from the
 * page, not the viewport: it is the `page` container.
 */
export const PAGE_CLASS =
  '@container/page flex h-full min-h-0 flex-col bg-background text-foreground';

/** The bar: solid, under the notch, a hairline once something scrolls under it. */
export const BAR_CLASS =
  "relative z-sticky shrink-0 bg-background pt-[env(safe-area-inset-top)] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-[under]:after:opacity-100";

/** Its row: the button that opens the drawer below `md`, the title, the end. */
export const BAR_ROW_CLASS =
  'flex h-13 items-center gap-1 pr-[max(0.25rem,env(safe-area-inset-right))] pl-[max(0.25rem,env(safe-area-inset-left))]';
export const BAR_MENU_CLASS = 'md:hidden';
export const BAR_TITLE_CLASS = 'flex min-w-0 flex-1 flex-col pl-1 md:pl-3';
/** Outside an App Shell no menu button comes first, so the title starts where the content does. */
export const BAR_TITLE_ALONE_CLASS = 'pl-3';
export const BAR_TITLE_TEXT_CLASS = 'truncate text-bar';
export const BAR_SUBTITLE_CLASS =
  'truncate text-[12px] leading-4 text-muted-foreground';
export const BAR_END_CLASS = 'flex shrink-0 items-center';

/** Where a `bar` Dock moves to from `md`: before the bar's end, or nothing. */
export const BAR_DOCK_CLASS =
  'flex shrink-0 items-center empty:hidden last:pr-3';
export const BAR_ACTION_CLASS = 'flex items-center gap-3 pr-1';
/** Its reason, beside it, once the page has room for one. */
export const BAR_ACTION_REASON_CLASS =
  'sr-only max-w-72 truncate text-caption text-muted-foreground @2xl/page:not-sr-only';

/** The scroller: it alone scrolls, and never hands a scroll on. */
export const SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]';

/** The column inside it: 768px at most, centered, on the 16px gutter, 32px on a wide page. */
export const CONTENT_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pb-6 pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

/** Room under the content for the home indicator, when no dock takes it. */
export const CONTENT_BOTTOM_CLASS =
  'pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** A page whose content lays itself out: it fills what is left, and scrolls itself. */
export const FILL_CLASS = 'flex min-h-0 flex-1 flex-col';

/** The dock: the page's one primary action, at its foot, over the home indicator. */
export const DOCK_CLASS =
  'relative shrink-0 border-t-(length:--hairline) border-border bg-background pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]';
export const DOCK_INNER_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';
export const DOCK_REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';
