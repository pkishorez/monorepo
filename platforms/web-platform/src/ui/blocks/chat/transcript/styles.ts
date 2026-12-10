/*
 * How a transcript draws: a scroller that fills what holds it, its
 * messages in a reading column, the room between them, and the button
 * back to the end floating over its foot. Tailwind needs every class
 * written out, so each lives here whole.
 */

/** What holds the scroller and the button over it. */
export const ROOT_CLASS = 'relative flex min-h-0 min-w-0 flex-1 flex-col';

/**
 * The scroller. It keeps its own place (`transcript.tsx`), so the
 * browser's own keeping is off, and a scroll at its ends stays in it.
 * Its width is a container, so the column follows the room it has, not
 * the screen's.
 */
export const SCROLLER_CLASS =
  'min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none] @container/transcript';

/**
 * The reading column, 48rem at most, on the content's 16px gutter (32px
 * once there is room), clear of a phone's notch, with 32px under the last
 * message.
 */
export const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pb-8 pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/transcript:px-8';

/** Where older messages are asked for: a spinner while they come. */
export const OLDER_CLASS = 'flex h-12 items-center justify-center';

/**
 * One message, its room above it inside it, so measuring it measures the
 * room too, and its own margins never leak out (`flow-root`). A message
 * from the person starts a turn, so it stands further from what is above
 * than a reply does.
 */
export const ITEM_CLASS =
  'flow-root min-w-0 pt-10 has-[>[data-from=user]]:pt-14 @xl/transcript:pt-14 @xl/transcript:has-[>[data-from=user]]:pt-20';

/** The first message of all: just below the top. */
export const FIRST_CLASS = 'flow-root min-w-0 pt-4';

/** The button back to the end, centered over the transcript's foot. */
export const JUMP_CLASS =
  'absolute bottom-3 left-1/2 z-sticky -translate-x-1/2 rounded-lg border border-border bg-background shadow-lg';
