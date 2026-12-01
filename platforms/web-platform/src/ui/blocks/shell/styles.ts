/*
 * How the App sidebar draws: 240px with its words, or the 56px rail of
 * icons it becomes while a column is on screen. The nav carries
 * `data-rail` then, and each part reads it through `group/shell`, so the
 * switch is one attribute and instant. Tailwind needs every class written
 * out, so each lives here whole.
 */

/** The frame: the nav, then the app beside it, as tall as the screen the browser shows. */
export const SHELL_CLASS = 'flex h-dvh w-full';

/** Where the app goes: what is left beside the nav. */
export const MAIN_CLASS = 'flex min-h-0 min-w-0 flex-1 flex-col';

/**
 * The nav: nothing below WIDE; from it 240px, or 56px as a rail. It
 * scrolls as one, its header held at the top and the account at the foot.
 */
export const NAV_CLASS =
  'group/shell hidden w-60 shrink-0 flex-col overflow-y-auto overscroll-contain border-r-(length:--hairline) border-border bg-background lg:flex data-[rail]:w-14 data-[rail]:pt-2';

/** The wordmark: 52px, as tall as a screen's bar beside it. Not drawn in the rail. */
export const HEADER_CLASS =
  'sticky top-0 z-sticky flex h-13 shrink-0 items-center bg-background px-4 text-bar group-data-[rail]/shell:hidden';

/**
 * A section: its title, then its links, 20px under what is above, a link
 * such as Overview too; 4px when it comes first, right under the header.
 * In the rail, a hairline above it, between it and a link or a section
 * before it, none when it comes first. The Shell spaces it, so an app
 * never adds a margin.
 */
export const SECTION_CLASS =
  'mt-5 flex flex-col first:mt-1 [[data-shell-header]+&]:mt-1 group-data-[rail]/shell:mx-2 group-data-[rail]/shell:mt-2 group-data-[rail]/shell:border-t-(length:--hairline) group-data-[rail]/shell:border-border group-data-[rail]/shell:pt-2 group-data-[rail]/shell:first:mt-0 group-data-[rail]/shell:first:border-t-0 group-data-[rail]/shell:[[data-shell-header]+&]:mt-0 group-data-[rail]/shell:[[data-shell-header]+&]:border-t-0';
export const SECTION_TITLE_CLASS =
  'mx-2 px-2 pb-1 text-caption font-medium text-muted-foreground group-data-[rail]/shell:sr-only';

/**
 * One link: `h-item`, 44px under a thumb and 32px under a mouse, its
 * icon, its label in `text-control` and a badge at the end. Its wash sits
 * 8px in from the nav's sides, rounded, with the label on the header's
 * 16px: a faint 5% on hover; 8% and full-strength text while it is the
 * current one, never heavier. In the rail a 40px square, its label for
 * screen readers and its `title`, the badge on its corner.
 */
export const LINK_CLASS =
  'relative mx-2 flex h-item shrink-0 items-center gap-2.5 rounded-md px-2 text-control text-muted-foreground transition-colors duration-150 ease-out hover:bg-foreground/5 aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-4 [&_svg]:shrink-0 group-data-[rail]/shell:mx-auto group-data-[rail]/shell:size-10 group-data-[rail]/shell:justify-center group-data-[rail]/shell:px-0';
export const LINK_LABEL_CLASS =
  'min-w-0 flex-1 truncate group-data-[rail]/shell:sr-only';
export const BADGE_CLASS =
  'flex shrink-0 items-center group-data-[rail]/shell:absolute group-data-[rail]/shell:top-1.5 group-data-[rail]/shell:right-1.5';

/** Keeps the account at the foot of a short nav, 12px under the last link at least. */
export const FOOT_SPACER_CLASS = 'min-h-3 flex-1';

/** The account at the foot: an avatar and a name, 52px; in the rail the avatar alone, centered. */
export const ACCOUNT_CLASS =
  'sticky bottom-0 z-sticky flex h-13 shrink-0 items-center gap-2.5 border-t-(length:--hairline) border-border bg-background px-3 text-foreground transition-colors duration-150 ease-out outline-none hover:bg-foreground/5 aria-[current=page]:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring group-data-[rail]/shell:justify-center group-data-[rail]/shell:px-0';
export const AVATAR_CLASS =
  'grid size-7 shrink-0 place-items-center rounded-full bg-muted text-caption font-semibold ring-1 ring-border ring-inset';
export const ACCOUNT_NAME_CLASS =
  'min-w-0 truncate text-label font-normal group-data-[rail]/shell:sr-only';
