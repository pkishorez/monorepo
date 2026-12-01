/*
 * How rows draw: a section's header, the list that runs edge to edge
 * past the content's gutter, the hairline between rows inset to where
 * their text starts, the row itself at a thumb's and a mouse's size, and
 * a dot that sits on the first line beside it. Tailwind needs every
 * class written out, so each lives here whole.
 */

/** A section: 28px under what is above, its header 8px over its list. */
export const SECTION_CLASS = 'mt-7';
export const SECTION_HEADER_CLASS =
  'flex items-baseline justify-between gap-3 pb-2';
export const SECTION_TITLE_CLASS =
  'text-caption font-medium text-muted-foreground';

/**
 * The list: out past the content's gutter to the screen's edges, so a
 * row's press fills the width, and `--gutter` brings its text back to the
 * content's edge: 16px, 32px from a 48rem-wide screen.
 */
export const LIST_CLASS =
  '-mx-4 [--gutter:1rem] @3xl/screen:-mx-8 @3xl/screen:[--gutter:2rem]';

/** What leads a row's text, and so where the hairline above it starts. */
export type ListDivider = 'none' | 'text' | 'dot' | 'check' | 'glyph' | 'media';

/**
 * An item: a hairline above it, none on the first, so none under the last.
 * From WIDE it stops 8px short of the right edge, where the inset rows do.
 */
export const ITEM_CLASS =
  "relative before:pointer-events-none before:absolute before:top-0 before:right-0 before:border-t-(length:--hairline) before:border-border before:content-[''] first:before:hidden lg:before:right-2";

/** Where the hairline starts: the gutter, then what leads the text and the 12px after it. */
export const DIVIDER_CLASS = {
  none: 'before:hidden',
  text: 'before:left-(--gutter)',
  dot: 'before:left-[calc(var(--gutter)+20px)]',
  check: 'before:left-[calc(var(--gutter)+32px)]',
  glyph: 'before:left-[calc(var(--gutter)+48px)]',
  media: 'before:left-[calc(var(--gutter)+108px)]',
} as const satisfies Record<ListDivider, string>;

/**
 * A row: its lead, its text and its end in a line, padded to the gutter.
 * On a phone it runs edge to edge, and so does its wash. From WIDE (`lg`)
 * the wash is inset: the row stands 8px in from each side with rounded
 * corners, and its padding gives the 8px back, so its text stays on the
 * gutter and nothing moves when a row becomes current.
 */
export const ROW_CLASS =
  'relative flex w-full items-center gap-3 px-(--gutter) text-left lg:mx-2 lg:w-[calc(100%-1rem)] lg:rounded-md lg:px-[calc(var(--gutter)-0.5rem)]';

/**
 * How tall a row is at least, by its lines: `min-h-row` (44px under a
 * thumb, 36px under a mouse) or `min-h-row-2` (56px, 48px). The padding
 * is what a `ListTitle`, and a `ListCaption` under it, leave of that
 * height, so a row of them is exactly as tall, and its text sits where a
 * lead's box puts the first line. In a one-line row a lead centers on the
 * row, whatever the text is set in.
 */
export const ROW_LINES_CLASS = {
  1: 'min-h-row py-2.5 pointer-fine:py-2 [&>[data-list-lead]]:self-center',
  2: 'min-h-row-2 py-1.75 pointer-fine:py-1.25',
} as const;

/**
 * A row that opens something: a faint wash, 5% of the text color, on
 * hover, on a press (late on touch, so a scroll doesn't light every row
 * it crosses) and on focus; 8% while it is the current one. The text
 * keeps its color and nothing moves. A ring for the keyboard.
 */
export const PRESS_CLASS =
  'transition-colors duration-150 ease-out outline-none select-none hover:bg-foreground/5 active:bg-foreground/5 pointer-coarse:active:delay-100 focus-visible:bg-foreground/5 aria-[current=page]:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [-webkit-touch-callout:none]';

/**
 * What leads a row's text, in a box as tall as the first line beside it,
 * so it centers on that line however many follow. It is marked
 * `data-list-lead`, so a one-line row can center it instead.
 */
export const LEAD_CLASS = 'flex shrink-0 items-center self-start';
export const LEAD_LINE_CLASS = {
  caption: 'h-[18px]',
  label: 'h-5',
  title: 'text-control h-lh',
  body: 'h-6',
} as const;

/**
 * A checkbox's box: as wide as a checkbox under a thumb, 20px, at every
 * pointer, so the text after it starts 32px past the gutter (48px from a
 * phone's edge) whether the checkbox is 20px or 16px. The checkbox sits
 * at its start, on the gutter.
 */
export const CHECK_CLASS = 'w-5';

/** The text of a row: its title over its caption, taking the room left. */
export const TEXT_CLASS = 'flex min-w-0 flex-1 flex-col';

/**
 * A row's title, in `text-control`: 16px under a thumb, 14px under a
 * mouse, a little heavier than what it says about it.
 */
export const TITLE_CLASS = 'truncate text-control font-medium';

/** What a row says under its title, in `caption`, its numbers fixed-width. */
export const CAPTION_CLASS =
  'truncate text-caption text-muted-foreground tabular-nums';

/** The chevron at a row's end, for a row that opens a screen. */
export const CHEVRON_CLASS =
  'size-4 shrink-0 self-center text-muted-foreground';
