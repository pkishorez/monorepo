export const REPORT_CLASS = 'flex flex-col gap-3 py-2';

export const STATE_CLASS = 'flex min-h-11 items-center gap-3';

export const STATE_TEXT_CLASS = 'flex min-w-0 flex-1 flex-col';

export const STATE_TITLE_CLASS = 'text-control font-medium tabular-nums';

export const STATE_LINE_CLASS =
  'text-caption text-pretty text-muted-foreground tabular-nums';

export const LOG_CLASS =
  'max-h-44 overflow-y-auto overscroll-contain rounded-control bg-muted px-3 py-2.5 font-mono text-caption whitespace-pre-wrap wrap-anywhere text-muted-foreground';

export const PROBLEM_CLASS =
  'flex flex-col items-start gap-2 *:data-log:w-full';

export const NUMBERS_CLASS =
  'grid grid-cols-3 gap-3 border-y-(length:--hairline) border-border py-3';

export const NUMBER_CLASS = 'flex flex-col-reverse';

export const NUMBER_NAME_CLASS = 'text-caption text-muted-foreground';

export const NUMBER_VALUE_CLASS = 'text-lede font-semibold tabular-nums';

export const HISTORY_TITLE_CLASS = 'text-caption text-muted-foreground';

export const BUILD_CLASS =
  'grid min-h-7 grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-caption tabular-nums';

export const BUILD_WHEN_CLASS = 'text-muted-foreground';

export const BUILD_BAR_CLASS = 'block h-1.5 rounded-full bg-foreground/30';

export const BUILD_FAILED_BAR_CLASS = 'bg-destructive';

export const FAILED_CLASS = 'text-destructive';
