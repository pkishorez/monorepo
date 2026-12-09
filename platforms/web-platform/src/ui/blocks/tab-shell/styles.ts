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
 * The tabs at the start. On a phone they stand from the left, each the
 * same fixed width, so a tab added later takes the next place and moves
 * none before it; past the bar's width they slide sideways. From `md`
 * they stack from the top.
 */
export const START_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:flex-none md:flex-col md:gap-1 md:overflow-visible [&::-webkit-scrollbar]:hidden';

/** The tabs at the end, such as settings: always in view, fixed at the bar's right end or the rail's foot. */
export const END_CLASS = 'flex shrink-0 md:mt-auto md:flex-col md:gap-1';

/** What sits under the rail's last tab from `md`, such as the account's avatar. Nothing on a phone. */
export const FOOT_CLASS =
  'hidden md:flex md:justify-center md:pt-3 md:empty:hidden';

/**
 * A tab: its icon over its label. On a phone each is 80px wide and the
 * bar's height, and the current one is washed whole, 8% of the text
 * color, with a 2px bar along its top edge; in the rail each is the
 * rail's width, rounded, washed the same. Its press and the keyboard's
 * ring are its own.
 */
export const TAB_CLASS =
  'group/tab relative flex w-20 flex-none flex-col items-center justify-center gap-0.5 px-1 pt-2 pb-1.5 text-muted-foreground outline-none select-none touch-manipulation transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-transparent before:transition-colors before:duration-150 hover:bg-foreground/5 hover:text-foreground active:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground aria-[current=page]:before:bg-foreground md:mx-1 md:w-auto md:rounded-lg md:px-0.5 md:py-1.5 md:before:hidden';

/** Where the icon sits, in its tab's color: the tab itself carries the wash. */
export const PILL_CLASS =
  'relative grid h-7 w-14 place-items-center [&_svg]:size-5 [&_svg]:shrink-0';

/** Its label: 12px, cut short with an ellipsis, in its tab's color. */
export const LABEL_CLASS =
  'max-w-full truncate px-0.5 text-[12px] leading-4 font-medium';

/** A badge, such as a StatusDot, on the icon's top right, ringed in the background so it reads on the wash. */
export const BADGE_CLASS =
  'pointer-events-none absolute top-0.5 right-3 flex rounded-full ring-2 ring-background';
