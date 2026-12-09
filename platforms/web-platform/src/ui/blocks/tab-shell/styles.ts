/*
 * How the Tab Shell draws: its tabs in a bar at the foot of a phone,
 * over the home indicator, and in a rail down the left from `md`, with
 * the current tab's panel filling the rest. Tailwind needs every class
 * written out, so each lives here whole.
 */

/** From this width the tabs stand in a rail at the left: Tailwind's `md`. */
export const WIDE = '(min-width: 48rem)';

/** The frame: as tall as the screen the browser shows, the panels and the tabs in it. */
export const FRAME_CLASS =
  'flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground md:flex-row';

/** Where the panels stand: all that the tabs leave. */
export const PANELS_CLASS =
  'relative order-first min-h-0 min-w-0 flex-1 md:order-none';

/** One panel: the whole of that room, drawn only while its tab is current. */
export const PANEL_CLASS = 'absolute inset-0 flex flex-col';

/**
 * The tabs. On a phone a bar at the foot, a hairline over it, clear of
 * the home indicator and the sides of a phone held sideways; from `md` a
 * rail down the left, clear of the notch.
 */
export const NAV_CLASS =
  'relative flex shrink-0 items-stretch border-t-(length:--hairline) border-border bg-background pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:w-22 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:pt-[calc(0.75rem+env(safe-area-inset-top))] md:pr-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]';

/**
 * The tabs at the start. On a phone they share the bar with the end ones,
 * each as wide as the next, and slide sideways only when more than fit;
 * from `md` they stack from the top. Its grow is its count of tabs.
 */
export const START_CLASS =
  'flex min-w-0 basis-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:flex-none! md:basis-auto md:flex-col md:gap-1 md:overflow-visible [&::-webkit-scrollbar]:hidden';

/** The tabs at the end, such as settings: always in view, at the bar's end or the rail's foot. */
export const END_CLASS =
  'flex shrink-0 basis-0 md:mt-auto md:flex-none! md:basis-auto md:flex-col md:gap-1';

/** What sits under the rail's last tab from `md`, such as the account's avatar. Nothing on a phone. */
export const FOOT_CLASS =
  'hidden md:flex md:justify-center md:pt-3 md:empty:hidden';

/**
 * A tab: its icon in a pill, its label under it. On a phone the bar's
 * width is shared out, at least 64px each, and 58px tall; in the rail each
 * is the rail's width. Its press and the keyboard's ring are its own.
 */
export const TAB_CLASS =
  'group/tab relative flex min-w-16 flex-1 basis-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 pt-1.5 pb-1.5 outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:mx-1 md:min-w-0 md:px-0.5 md:flex-none md:basis-auto md:py-1.5';

/**
 * The pill the icon sits in: muted until its tab is current, then a faint
 * wash, 8% of the text color, and the text color. A wash of 5% under a
 * mouse, and on a press.
 */
export const PILL_CLASS =
  'relative grid h-7 w-14 place-items-center rounded-full text-muted-foreground transition-colors duration-150 ease-out group-hover/tab:bg-foreground/5 group-hover/tab:text-foreground group-active/tab:bg-foreground/8 group-aria-[current=page]/tab:bg-foreground/8 group-aria-[current=page]/tab:text-foreground [&_svg]:size-5 [&_svg]:shrink-0';

/** Its label: 12px, cut short with an ellipsis, as bright as its pill. */
export const LABEL_CLASS =
  'max-w-full truncate px-0.5 text-[12px] leading-4 font-medium text-muted-foreground transition-colors duration-150 ease-out group-hover/tab:text-foreground group-aria-[current=page]/tab:text-foreground';

/** A badge, such as a StatusDot, on the icon's top right, ringed in the background so it reads on the wash. */
export const BADGE_CLASS =
  'pointer-events-none absolute top-0.5 right-3 flex rounded-full ring-2 ring-background';
