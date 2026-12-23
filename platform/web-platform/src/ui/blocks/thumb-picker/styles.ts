import { cn } from '../../foundations/index.ts';
import { DIM } from '../../components/shared/index.ts';

export const LAYER_CLASS =
  'pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 text-popover-foreground';

export const DIM_CLASS = cn('absolute inset-0', DIM);

export const PLACE_CLASS =
  'absolute left-1/2 w-[min(15rem,calc(100vw-3rem))] -translate-x-1/2';

export const CARD_CLASS =
  'absolute inset-x-0 top-0 origin-top overflow-hidden rounded-surface border border-border bg-popover p-1 shadow-lg';

export const VEIL_CLASS = 'pointer-events-none absolute inset-0 bg-background';

export const WINDOW_CLASS = 'relative overflow-hidden';

export const ROW_CLASS =
  'relative flex h-8 items-center gap-2 px-2.5 text-label [&_svg]:relative [&_svg]:size-3.5 [&_svg]:shrink-0';

export const MARK_CLASS =
  'absolute inset-x-0 top-0 h-8 rounded-control bg-foreground/8 transition-colors duration-150 data-behind:bg-foreground/5';

export const HERE_CLASS =
  'relative size-1.5 shrink-0 rounded-full bg-muted-foreground';

export const LEGEND_CLASS =
  'absolute inset-x-0 bottom-[max(1.5rem,var(--safe-bottom,env(safe-area-inset-bottom)))] flex justify-center';

export const LEGEND_PILL_CLASS =
  'flex items-center gap-3 rounded-full border border-border bg-popover/90 px-3 py-1 text-caption text-muted-foreground shadow-lg [&_svg]:size-3.5';
