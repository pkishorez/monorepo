/*
 * How the sidebar draws: the dim behind it on a phone, the panel, the
 * button that opens it, and the rail its links hang off. Tailwind needs
 * every class written out, so what changes at the breakpoint is spelled
 * once for each one a sidebar can switch at.
 */

/** Where a sidebar stops being a drawer: Tailwind's `md`, 768px, or `lg`, 1024px; or `none`, a drawer at every width. */
export type SidebarBreakpoint = 'md' | 'lg' | 'none';

/** The media query each breakpoint starts at. */
export const WIDE = {
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  none: 'not all',
} as const satisfies Record<SidebarBreakpoint, string>;

/** A touch screen below the breakpoint: where a swipe moves the drawer. */
export const SWIPES = {
  md: '(pointer: coarse) and (max-width: 47.98rem)',
  lg: '(pointer: coarse) and (max-width: 63.98rem)',
  none: '(pointer: coarse)',
} as const satisfies Record<SidebarBreakpoint, string>;

/** What a drawer-only part hides from the breakpoint up. */
export const NARROW_ONLY = {
  md: 'md:hidden',
  lg: 'lg:hidden',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

/**
 * The black behind the open drawer, at its darkest once the drawer is all
 * the way out: 45% in a light theme, 70% in a dark one, where black over
 * a near-black page needs more to read as set aside. It is an image, not a
 * background color, so iOS Safari never paints its bars solid black from
 * it (see `DIM` in shared/surfaces).
 */
export const SCRIM_CLASS =
  'fixed inset-0 z-overlay bg-transparent bg-[linear-gradient(light-dark(oklch(0_0_0/0.45),oklch(0_0_0/0.7)),light-dark(oklch(0_0_0/0.45),oklch(0_0_0/0.7)))]';

/**
 * The surface the drawer and all around the page share under every effect
 * but `overlay`: the page's own background, so as the drawer opens the
 * screen's edges, and the system bars colored from them, never change.
 */
const ROOM = '[--sidebar-room:var(--color-background)]';

/**
 * The drawer: pinned to the left edge, as wide as `--sidebar-width` but
 * never more than 85% of the screen, over everything with a shadow along
 * its open side. In a light theme it is the page's background; in a dark
 * one, where no shadow shows, it is the card's, a step lighter than the
 * page, so it stands out from the dimmed page by its own surface. Its
 * background runs 40px past its left edge, so a pull past open never
 * shows a gap.
 */
export const DRAWER_CLASS =
  'fixed inset-y-0 left-0 z-overlay flex w-[min(var(--sidebar-width),85vw)] flex-col border-r border-border [--drawer-surface:light-dark(var(--color-background),var(--color-card))] bg-(--drawer-surface) shadow-[16px_0_48px_-12px_rgb(0_0_0/0.45)] before:absolute before:inset-y-0 before:right-full before:w-10 before:bg-(--drawer-surface)';

/**
 * What a panel undoes from its breakpoint up, to stand as a column in the
 * page: in the flow, still, always seen, and no shadow. Its width is the
 * app's, through `className`.
 */
export const COLUMN = {
  md: 'md:static md:z-auto md:w-auto md:bg-background md:shadow-none md:before:hidden md:after:hidden md:transform-none! md:opacity-100! md:visible!',
  lg: 'lg:static lg:z-auto lg:w-auto lg:bg-background lg:shadow-none lg:before:hidden lg:after:hidden lg:transform-none! lg:opacity-100! lg:visible!',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

/** The drawer under every effect but `overlay`: the room's surface, with no border or shadow. */
export const DRAWER_ROOM_CLASS = `${ROOM} border-r-0 shadow-none bg-(--sidebar-room) before:bg-(--sidebar-room)`;

/**
 * A drawer under the page, for `stage`: on no layer, below the
 * page, its surface running on past its right edge under the whole page,
 * so wherever the page goes it stands on the room.
 */
export const DRAWER_UNDER_CLASS =
  'z-auto! before:hidden after:absolute after:inset-y-0 after:left-full after:w-screen after:bg-(--sidebar-room)';

/**
 * The page beside a sidebar: its own box, clipped to its corners as they
 * round under `stage`. It takes the page's size from the app.
 */
export const CONTENT_CLASS = `${ROOM} relative flex min-w-0 flex-col overflow-hidden bg-background`;

/**
 * The page over a drawer under it: on the sticky layer, so above it
 * wherever the drawer is drawn, its own sticky bars kept inside it. A
 * clear outline and a hidden back keep its edges smooth as it turns.
 */
export const CONTENT_UNDER_CLASS =
  'z-sticky outline outline-transparent backface-hidden';

/** What the page undoes from its breakpoint up: still, square, in the flow. */
export const CONTENT_FLAT = {
  md: 'md:transform-none! md:rounded-none! md:shadow-none',
  lg: 'lg:transform-none! lg:rounded-none! lg:shadow-none',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

/** What the page's content fills: all of it, as a column. */
export const CONTENT_INNER_CLASS = 'flex min-h-0 flex-1 flex-col';

/**
 * The page's own tint as it moves aside, under every effect but `overlay`,
 * which dims behind the drawer instead: a wash of its ink, 6% in a light
 * theme and 9% in a dark one, so it greys on a light room and lifts off a
 * dark one, its edge always plain against the room around it.
 */
export const PAGE_DIM_CLASS =
  'absolute inset-0 z-overlay bg-transparent bg-[linear-gradient(light-dark(color-mix(in_oklch,var(--color-foreground)_6%,transparent),color-mix(in_oklch,var(--color-foreground)_9%,transparent)),light-dark(color-mix(in_oklch,var(--color-foreground)_6%,transparent),color-mix(in_oklch,var(--color-foreground)_9%,transparent)))]';

/**
 * A section's heading: its title in full-strength text, an import path or
 * the like under it as a caption. A path is a name, not code, so it is
 * set in the sans like everything else; monospace is for code alone.
 */
export const HEADING_CLASS = 'px-2';
export const TITLE_CLASS = 'block text-label font-semibold text-foreground';
export const PATH_CLASS =
  'mt-0.5 block truncate text-caption text-muted-foreground';

/**
 * A header across the top of a sidebar: as tall as a screen's bar, 52px
 * at every pointer, its title on the 16px gutter (4px, then 12px) in
 * `text-bar`, as a `Header` sets its own, and its buttons at
 * the end, their edge 4px in. Like a `Header`, it starts below the
 * status bar and the notch, so in an app drawn edge to edge the clock
 * never covers it.
 */
export const HEADER_CLASS =
  'box-content flex h-13 shrink-0 items-center gap-1 px-1 pt-[env(safe-area-inset-top)]';
export const HEADER_TITLE_CLASS = 'min-w-0 flex-1 truncate pl-3 text-bar';
export const HEADER_END_CLASS = 'flex shrink-0 items-center';

/** The line a section's links hang off. */
export const RAIL_CLASS = 'relative mt-2.5 ml-2 border-l border-border';

/** The bar on the line beside the current link: placed by script, so it starts unseen. */
export const BAR_CLASS =
  'pointer-events-none absolute top-0 -left-px w-0.5 rounded-full bg-foreground opacity-0 motion-reduce:transition-none!';

/** How the bar slides from one link to the next. */
export const BAR_MOVE =
  'transform 250ms cubic-bezier(0.23, 1, 0.32, 1), height 250ms cubic-bezier(0.23, 1, 0.32, 1)';

/** A group's title, on the line above its links; the first group's sits closer to the heading. */
export const GROUP_TITLE_CLASS =
  'pt-4 pr-2 pb-1 pl-4 text-caption font-semibold text-muted-foreground group-first-of-type/sidebar-group:pt-1.5';

/**
 * One link: `min-h-item`, 44px under a thumb and 32px under a mouse, in
 * `text-control`. Its wash is inset 4px from the line, with rounded
 * corners, and its text 16px from the line as before: a faint 5% on
 * hover, 8% and full-strength text while it is the current one, never
 * heavier, so nothing shifts.
 */
export const LINK_CLASS =
  'ml-1 flex min-h-item items-center rounded-md py-1 pr-2 pl-3 text-control text-muted-foreground transition-colors duration-150 ease-out hover:bg-foreground/5 aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
