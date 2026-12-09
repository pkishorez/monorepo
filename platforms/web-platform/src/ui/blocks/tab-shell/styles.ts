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
 * The tabs. On a phone a bar at the foot, a hairline over it, 6px in
 * from each side so no tab meets a screen's rounded corner, clear of the
 * home indicator and the sides of a phone held sideways; from `md` a
 * rail down the left, clear of the notch.
 */
export const NAV_CLASS =
  'relative flex shrink-0 items-stretch border-t-(length:--hairline) border-border bg-background pt-1 pr-[calc(0.375rem+env(safe-area-inset-right))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[calc(0.375rem+env(safe-area-inset-left))] md:w-22 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:pt-[calc(0.75rem+env(safe-area-inset-top))] md:pr-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pl-0';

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
 * bar's height; in the rail each is the rail's width. The current one is
 * a rounded block of 8% of the text color, 12px round, set 2px inside
 * the tab so neighbours never touch; 5% under a mouse and on a press.
 * Its press and the keyboard's ring are its own.
 */
export const TAB_CLASS =
  'group/tab relative isolate flex w-20 flex-none flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-muted-foreground outline-none select-none touch-manipulation transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] before:absolute before:inset-0.5 before:-z-10 before:rounded-xl before:bg-transparent before:transition-colors before:duration-150 before:ease-out hover:text-foreground hover:before:bg-foreground/5 active:before:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground aria-[current=page]:before:bg-foreground/8 md:mx-1 md:w-auto md:px-0.5';

/** Where the icon sits, in its tab's color: the tab itself carries the wash. */
export const PILL_CLASS =
  'relative grid h-7 w-14 place-items-center [&_svg]:size-5 [&_svg]:shrink-0';

/** Its label: 12px, cut short with an ellipsis, in its tab's color. */
export const LABEL_CLASS =
  'max-w-full truncate px-0.5 text-[12px] leading-4 font-medium';

/** A badge, such as a StatusDot, on the icon's top right, ringed in the background so it reads on the wash. */
export const BADGE_CLASS =
  'pointer-events-none absolute top-0.5 right-3 flex rounded-full ring-2 ring-background';

/** The bar on a phone: the capsule at the left, each end tab a circle at the right, clear of the home indicator and a phone's sides. */
export const BAR_CLASS =
  'flex shrink-0 items-center gap-3 bg-background pt-2 pr-[calc(1rem+env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))]';

/**
 * The capsule the start tabs stand in, as wide as they need from the
 * left, so a new tab only makes it longer. It takes no pan of its own
 * while every tab fits, so a press can slide the pill; once more than
 * fit it scrolls sideways.
 */
export const CAPSULE_CLASS =
  'relative isolate mr-auto flex h-16 min-w-0 shrink items-center overflow-x-auto overscroll-x-contain rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-lg touch-none [scrollbar-width:none] data-overflows:touch-pan-x [&::-webkit-scrollbar]:hidden';

/** The darker pill under the current tab, sliding to it; it follows a finger without delay. */
export const INDICATOR_CLASS =
  'pointer-events-none absolute top-1.5 bottom-1.5 left-0 -z-10 rounded-full bg-background shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-dragging:transition-none motion-reduce:transition-none';

/** A tab in the capsule: its icon alone, 72px wide, the full height. */
export const CAPSULE_TAB_CLASS =
  'relative grid h-full w-18 flex-none place-items-center rounded-full text-muted-foreground outline-none select-none transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground';

/** An end tab's circle, as tall as the capsule. */
export const CIRCLE_CLASS =
  'grid size-16 flex-none place-items-center rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-lg';

/** The end tab in its circle, darker while current, as the pill is. */
export const CIRCLE_TAB_CLASS =
  'grid size-full place-items-center rounded-full text-muted-foreground outline-none select-none transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-sm';

/** A tab's icon on a phone, 24px, its badge on the top right. */
export const ICON_CLASS =
  'relative grid place-items-center [&_svg]:size-6 [&_svg]:shrink-0 [&>[data-badge]]:-top-1 [&>[data-badge]]:-right-1.5';
