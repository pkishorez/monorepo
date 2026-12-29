export const SECTION_CLASS = 'mt-7';
export const SECTION_HEADER_CLASS =
  'flex items-baseline justify-between gap-3 pb-2';
export const SECTION_TITLE_CLASS =
  'text-caption font-medium text-muted-foreground';

export const LIST_CLASS =
  '-mx-4 [--gutter:1rem] @3xl/page:-mx-8 @3xl/page:[--gutter:2rem]';

/** What leads a row's text, and so where the hairline above it starts. */
export type ListDivider = 'none' | 'text' | 'dot' | 'check' | 'glyph' | 'media';

export const ITEM_CLASS =
  "relative before:pointer-events-none before:absolute before:top-0 before:right-0 before:border-t-(length:--hairline) before:border-border before:content-[''] first:before:hidden lg:before:right-2";

export const DIVIDER_CLASS = {
  none: 'before:hidden',
  text: 'before:left-(--gutter)',
  dot: 'before:left-[calc(var(--gutter)+20px)]',
  check: 'before:left-[calc(var(--gutter)+32px)]',
  glyph: 'before:left-[calc(var(--gutter)+48px)]',
  media: 'before:left-[calc(var(--gutter)+108px)]',
} as const satisfies Record<ListDivider, string>;

export const ROW_CLASS =
  'relative flex w-full items-center gap-3 px-(--gutter) text-left lg:mx-2 lg:w-[calc(100%-1rem)] lg:rounded-control lg:px-[calc(var(--gutter)-0.5rem)]';

export const ROW_LINES_CLASS = {
  1: 'min-h-row py-2.5 pointer-fine:py-2 [&_[data-list-lead]]:self-center',
  2: 'min-h-row-2 py-1.75 pointer-fine:py-1.25',
} as const;

export const PRESS_CLASS =
  'transition-colors duration-150 ease-out outline-none select-none hover:bg-foreground/5 active:bg-foreground/8 active:duration-75 pointer-coarse:not-active:duration-300 pointer-coarse:active:delay-50 focus-visible:bg-foreground/5 aria-[current=page]:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [-webkit-touch-callout:none]';

export const LEAD_CLASS = 'flex shrink-0 items-center self-start';
export const LEAD_LINE_CLASS = {
  caption: 'h-[18px]',
  label: 'h-5',
  title: 'text-control h-lh',
  body: 'h-6',
} as const;

export const CHECK_CLASS = 'w-5';

export const GLYPH_CLASS =
  'grid size-9 shrink-0 place-items-center rounded-control bg-foreground/7 [&_svg]:size-5';

export const TEXT_CLASS = 'flex min-w-0 flex-1 flex-col';

export const TITLE_CLASS = 'truncate text-control font-medium';

export const CAPTION_CLASS =
  'truncate text-caption text-muted-foreground tabular-nums';

export const CHEVRON_CLASS =
  'size-4 shrink-0 self-center text-muted-foreground';
