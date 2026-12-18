export const PAGE_CLASS =
  '@container/page keyboard-room flex h-full min-h-0 flex-col bg-background text-foreground';

export const BAR_ACTION_CLASS = 'flex items-center gap-3 pr-1';
export const BAR_ACTION_REASON_CLASS =
  'sr-only max-w-72 truncate text-caption text-muted-foreground @2xl/page:not-sr-only';

export const SCROLL_CLASS =
  'min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [-webkit-overflow-scrolling:touch]';

export const CONTENT_CLASS =
  '[--surface-gutter:1rem] [--surface-pad:0.5rem] [--surface-top:0.5rem] mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pb-6 pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';

export const CONTENT_BOTTOM_CLASS =
  'pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))]';

export const FILL_CLASS = 'flex min-h-0 flex-1 flex-col';

export const DOCK_CLASS =
  'relative shrink-0 border-t-(length:--hairline) border-border bg-background pt-2.5 pb-[calc(0.625rem+var(--safe-bottom,env(safe-area-inset-bottom)))]';
export const DOCK_INNER_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-2 pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';
export const DOCK_REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

export const WIDE = '(min-width: 48rem)';

export const REFRESH_ZONE_CLASS =
  'relative flex min-h-0 flex-1 flex-col overflow-hidden';
export const REFRESH_MOVING_CLASS = 'flex min-h-0 flex-1 flex-col';
export const REFRESH_BAND_CLASS =
  'pointer-events-none absolute inset-x-0 top-0 grid h-14 place-items-center text-label text-muted-foreground';
export const REFRESH_PART_CLASS =
  'col-start-1 row-start-1 flex items-center gap-2 transition-[opacity,scale] duration-200 ease-out';
export const REFRESH_ARC_CLASS =
  'size-6 fill-none stroke-current stroke-2 [stroke-linecap:round]';
