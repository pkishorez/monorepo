export const HEADER_CLASS =
  "relative z-sticky shrink-0 bg-background pt-[max(0.5rem,var(--safe-top))] md:pt-[max(1rem,var(--safe-top))] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-[under]:after:opacity-100";

export const ROW_CLASS =
  'flex min-h-13 items-center gap-1 pr-[max(0.25rem,var(--safe-right))] pl-[max(0.25rem,var(--safe-left))]';

export const TITLE_CLASS = 'flex min-w-0 flex-1 flex-col pl-1 first:pl-3';
export const TITLE_TEXT_CLASS = 'truncate text-bar';

export const LARGE_TITLE_CLASS = 'gap-0.5 py-3 md:py-1';
export const LARGE_TITLE_TEXT_CLASS = 'truncate text-screen';
export const SUBTITLE_CLASS =
  'truncate text-[12px] leading-4 text-muted-foreground';

export const ACTIONS_CLASS = 'flex shrink-0 items-center';

export const DOCK_SLOT_CLASS =
  'flex shrink-0 items-center empty:hidden last:pr-3';
