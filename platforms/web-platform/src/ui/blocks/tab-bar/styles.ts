/*
 * How a tab bar draws: a row clear of the phone's home indicator, a
 * capsule of tabs with a pill under the current one, and a tab on its own
 * as a circle beside it.
 */

/**
 * The bar: a row of capsules and circles, 16px in from the sides and
 * clear of the home indicator, the safe areas added to both. It is a
 * plain element in the flow, so it sits where the app puts it.
 */
export const BAR_CLASS =
  'flex shrink-0 items-center gap-3 bg-background pt-2 pr-[calc(1rem+env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))]';

/**
 * A capsule of tabs: as tall as a thumb wants, scrolling sideways once
 * they no longer fit, when a drag scrolls it rather than moves the pill.
 * One tab alone fills it, with no inset.
 */
export const GROUP_CLASS =
  'relative isolate mr-auto flex h-16 min-w-0 shrink items-center overflow-x-auto overscroll-x-contain rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-lg touch-none data-single:p-0 [scrollbar-width:none] data-overflows:touch-pan-x [&::-webkit-scrollbar]:hidden';

/** The pill under the current tab, before the tabs so they paint over it, which slides to the next, and follows a drag without lag. */
export const PILL_CLASS =
  'pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-background shadow-sm in-data-single:top-0 in-data-single:bottom-0 in-data-single:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-dragging:transition-none motion-reduce:transition-none';

/** What every tab is: a quiet icon, full-strength while current, never a blue flash under a thumb. */
const TAB_BASE =
  'relative grid place-items-center text-muted-foreground outline-none select-none transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:text-foreground [&_svg]:size-6 [&_svg]:shrink-0';

/** A tab in a capsule, its pill drawn by the capsule. Many of them narrow to 56px before the capsule scrolls. */
export const ITEM_CLASS = `${TAB_BASE} h-full w-18 min-w-14 shrink rounded-full focus-visible:-outline-offset-2 in-data-single:w-21`;

/** The circle a tab on its own sits in, the capsule's height. */
export const CIRCLE_CLASS =
  'grid size-16 flex-none place-items-center rounded-full border-(length:--hairline) border-border bg-muted shadow-lg';

/** A tab on its own: the circle filled, as the pill would, while current. */
export const CIRCLE_ITEM_CLASS = `${TAB_BASE} size-full rounded-full aria-[current=page]:bg-background aria-[current=page]:shadow-sm`;

/** A badge on the icon's corner, ringed in the bar's color so it reads over the icon. */
export const BADGE_CLASS =
  'pointer-events-none absolute -top-1 -right-1.5 flex rounded-full ring-2 ring-background';

/** The icon and its badge. */
export const ICON_CLASS = 'relative grid place-items-center';
