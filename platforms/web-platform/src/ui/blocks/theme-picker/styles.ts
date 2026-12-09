/*
 * Every class the Theme Picker draws with. Each choice is painted in the
 * theme it picks, so what a theme looks like is the choice itself.
 */

/** The panel: the popover's, tighter, a column of choices. */
export const PANEL_CLASS = 'w-60 gap-1 p-1.5';

/** What the panel is, over its choices. */
export const TITLE_CLASS =
  'px-2 pt-1 pb-1.5 text-caption font-medium text-muted-foreground';

/**
 * One choice: a row in its own theme's background and ink, its corners the
 * panel's less its padding. Its edge is a hairline drawn inside it, black
 * on a light theme and white on a dark one, so it shows on any panel.
 * Under the pointer a ring comes in around it; the one shown keeps a
 * firmer ring in the panel's own ink. A press sinks it a touch.
 */
export const OPTION_CLASS =
  'relative flex h-11 w-full items-center gap-3 rounded-[max(calc(var(--radius-xl)-0.375rem),0.25rem)] px-2.5 text-left text-control font-medium outline-2 outline-offset-2 outline-transparent transition-[outline-color,scale] duration-150 ease-out hover:outline-foreground/20 focus-visible:outline-foreground/40 active:scale-[0.97] aria-pressed:outline-foreground';

/** The hairline inside a choice, by its theme's scheme. */
export const EDGE = {
  light: 'shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]',
  dark: 'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]',
} as const;

/** The theme's accent, on a small tile at the start: its own primary, with "Aa" in the ink set on it. */
export const ACCENT_CLASS =
  'grid size-6 shrink-0 place-items-center rounded-md text-[0.6875rem] font-semibold';

/** The mark on the theme shown. */
export const CHECK_CLASS = 'ml-auto size-4 shrink-0';

/**
 * The button's swatch: the shown theme's background and ink, split on the
 * diagonal, in a hairline ring.
 */
export const SWATCH_CLASS =
  'size-4.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_light-dark(rgb(0_0_0/0.15),rgb(255_255_255/0.2))]';
