/*
 * Every class the Theme Picker draws with. Each choice shows a small
 * window of the app in its theme, so what a theme looks like is plain
 * before it is picked; the row around it is the panel's own.
 */

/** The panel: the popover's, tighter, a column of choices. */
export const PANEL_CLASS = 'w-64 gap-0.5 p-1.5';

/** What the panel is, over its choices. */
export const TITLE_CLASS =
  'px-2 pt-1 pb-1.5 text-caption font-medium text-muted-foreground';

/**
 * One choice: a row with the panel's corners less its padding. Under the
 * pointer, and pressed, it takes the panel's usual wash; nothing else
 * changes, so the rows never shift. The one shown is marked by its tick.
 */
export const OPTION_CLASS =
  'flex min-h-12 w-full items-center gap-3 rounded-[max(calc(var(--radius-xl)-0.375rem),0.25rem)] px-2 py-1.5 text-left transition-[background-color] duration-150 ease-out outline-none hover:bg-foreground/5 focus-visible:bg-foreground/5 active:bg-foreground/8';

/**
 * The small window of the app in a theme: its background, its sidebar
 * down the left with the theme's own color in it, and two lines of its
 * ink. Its edge is a hairline inside it, black on a light theme and white
 * on a dark one, so it shows on any panel.
 */
export const PREVIEW_CLASS =
  'flex h-8 w-11 shrink-0 overflow-hidden rounded-md';
export const PREVIEW_EDGE = {
  light: 'shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]',
  dark: 'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]',
} as const;
export const PREVIEW_SIDEBAR_CLASS =
  'flex w-3.5 shrink-0 flex-col items-center pt-1.5';
export const PREVIEW_ACCENT_CLASS = 'size-1.5 rounded-full';
export const PREVIEW_BODY_CLASS = 'flex flex-1 flex-col gap-1 p-1.5';
export const PREVIEW_LINE_CLASS = 'h-0.75 rounded-full';

/** The theme's name, and under it whether it is light or dark. */
export const NAME_CLASS = 'flex min-w-0 flex-1 flex-col';
export const NAME_TITLE_CLASS = 'text-control font-medium text-foreground';
export const NAME_SCHEME_CLASS = 'text-caption text-muted-foreground';

/** The tick on the theme shown. */
export const CHECK_CLASS = 'size-4 shrink-0 text-foreground';

/**
 * The button's swatch: the shown theme's background and ink, split on the
 * diagonal, in a hairline ring.
 */
export const SWATCH_CLASS =
  'size-4.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_light-dark(rgb(0_0_0/0.15),rgb(255_255_255/0.2))]';
