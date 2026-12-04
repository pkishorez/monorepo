/*
 * Every class Empty draws with, one constant per part. The frame centers
 * its parts and spaces them by how they belong: the title and its
 * description close together, the icon a little above them, the actions
 * further below. The frame places its parts, through their `data-slot`,
 * so no part sets its own margin.
 */

/** The centered frame, and where each part sits in it. */
export const EMPTY_CLASS =
  'flex flex-col items-center justify-center gap-2 px-6 py-12 text-center text-balance [&>[data-slot=empty-actions]]:mt-4 [&>[data-slot=empty-icon]]:mb-2';

/** A soft circle around an icon, which is drawn at 24px. */
export const ICON_CLASS =
  'flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:pointer-events-none [&_svg]:size-6 [&_svg]:shrink-0';

/**
 * What is missing, in `lede`: the line that leads the description below
 * it, which is in `body`, so it is the larger of the two.
 */
export const TITLE_CLASS = 'text-lede';

/** What to do about it, in a column no wider than a reading line. */
export const DESCRIPTION_CLASS = 'max-w-prose text-body text-muted-foreground';

/**
 * The buttons: stacked full width on a narrow screen, the primary one
 * last and nearest the thumb; in a centered row where there is room.
 */
export const ACTIONS_CLASS =
  'flex flex-col gap-2 self-stretch sm:flex-row sm:justify-center';
