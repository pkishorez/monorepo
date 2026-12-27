export const FRAME_CLASS =
  'relative flex min-w-0 flex-1 flex-col items-start gap-0.5 py-3 pl-1 md:py-1 transition-opacity duration-150 ease-out first:pl-3 has-[button:active]:opacity-60';

export const HEADING_CLASS = 'flex max-w-full min-w-0';

export const BUTTON_CLASS =
  'flex max-w-full min-w-0 items-center gap-1 rounded-control text-left text-screen outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-y-1 before:right-0 before:left-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:mt-1 [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground';

export const LINE_CLASS =
  'flex h-5 max-w-full min-w-0 items-center gap-1.5 text-caption/5 text-muted-foreground tabular-nums';

export const LINE_TEXT_CLASS =
  'truncate transition-opacity duration-200 ease-out starting:opacity-0';

export const LINE_LATE_CLASS = 'animate-shown-late';

export const SECTIONS_CLASS =
  'flex h-[min(26rem,65dvh)] min-h-0 shrink-0 flex-col';

export const TABS_CLASS = 'gap-2';

export const PANELS_CLASS = '-mx-(--surface-gutter)';

export const PANEL_CLASS = 'px-(--surface-gutter) pb-2';

export const FACT_VALUE_CLASS =
  'min-w-0 text-right text-label font-normal text-pretty text-muted-foreground tabular-nums';

export const UPDATE_CLASS =
  'my-2 flex min-h-15 items-center gap-3 rounded-card bg-foreground/5 py-2 pr-2 pl-4';

export const UPDATE_TEXT_CLASS = 'flex min-w-0 flex-1 flex-col';

export const UPDATE_LINE_CLASS =
  'text-caption text-pretty text-muted-foreground';

export const UPDATE_PROBLEM_CLASS = 'text-caption text-pretty text-destructive';

export const UPDATE_SPINNER_CLASS = 'mx-3 text-muted-foreground';
