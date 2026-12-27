/** What an opened screen is on a wide one: a whole `page`, or a `panel` beside the list it came from. */
export type StackWide = 'page' | 'panel';

export const STACK_CLASS =
  'relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden';

export const BASE_CLASS =
  'relative flex min-h-0 min-w-0 flex-1 flex-col md:transform-none!';

export const DIM_CLASS =
  'pointer-events-none absolute inset-0 z-sticky bg-black/20 md:hidden';

const SHEET_CLASS =
  'absolute inset-0 z-sticky flex min-h-0 flex-col bg-background overflow-clip shadow-[-12px_0_32px_-16px_rgb(0_0_0/0.25)] outline-none md:transform-none! md:rounded-none! md:shadow-none';

export const LAYER_CLASS =
  'relative isolate flex min-h-0 min-w-0 flex-1 flex-col';

export const PEEK = 12;

export const CORNER = 20;

export const EDGE_CLASS =
  'pointer-events-none absolute inset-0 z-sticky flex items-center rounded-[inherit] border-l border-foreground/25 bg-[color-mix(in_oklab,var(--foreground)_12%,var(--background))] pl-1 md:hidden';

export const GRIP_CLASS = 'h-10 w-1 rounded-full bg-foreground/50';

export const SHEET = {
  page: SHEET_CLASS,
  panel: `${SHEET_CLASS} md:static md:w-104 md:shrink-0 md:border-l-(length:--hairline) md:border-border`,
} as const satisfies Record<StackWide, string>;

export const ZONE_CLASS = 'contents';

export const SCREEN_ZONE_CLASS = 'flex min-h-0 min-w-0 flex-1';
