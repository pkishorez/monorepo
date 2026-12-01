/*
 * How a Thumb Picker's lists are sized, worked out from numbers alone so
 * nothing is measured while a finger moves. Every row is one height, so a
 * list's height follows from how many rows it shows. It hangs from near
 * the top of the screen, clear of the thumbs, which work the middle and
 * the bottom; a list too long to fit above them shows a window of its
 * rows that scrolls only as the marked one nears an end.
 */

/** A row's height, in px: compact, as a row is moved to and never tapped. */
export const ROW = 32;
/** How far, in px, the picker hangs below the top of the screen and its safe area. */
export const TOP = 96;
/** What the card takes besides its rows, in px: the trail, its hairline and the room around the list. */
const CHROME = 32 + 1 + 8 + 2;
/** The fewest and the most rows a list shows at once. */
const ROWS = { least: 5, most: 11 } as const;

/** How many rows a list may show on a screen `height` px tall: what fits above the thumbs. */
export const rowsFor = (height: number): number =>
  Math.max(
    ROWS.least,
    Math.min(ROWS.most, Math.floor((height * 0.62 - TOP - CHROME) / ROW)),
  );

/**
 * The first row a window of `shown` rows starts at. It stays where it was,
 * `from`, while the marked row is clear of its ends, and moves only as
 * far as keeps a row in sight past the marked one, as a native list
 * scrolls; with no `from` yet, the marked row is put in the middle.
 */
export const windowFrom = (
  count: number,
  shown: number,
  marked: number,
  from?: number,
): number => {
  const most = Math.max(0, count - shown);
  const clamp = (at: number) => Math.max(0, Math.min(at, most));
  if (from === undefined) return clamp(marked - Math.floor(shown / 2));
  const at = clamp(from);
  if (marked < at + 1) return clamp(marked - 1);
  if (marked > at + shown - 2) return clamp(marked - shown + 2);
  return at;
};
