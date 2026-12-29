import { cn } from '../../foundations/index.ts';
import { SINK } from '../shared/index.ts';

export type SegmentedControlSize = 'default' | 'sm';

export const ROOT_CLASS =
  'relative isolate inline-flex max-w-full items-center gap-0.5 rounded-[calc(var(--radius-control)+0.125rem)] bg-muted p-0.5 data-disabled:opacity-50';

export const INDICATOR_CLASS = cn(
  'pointer-events-none absolute top-(--segmented-control-indicator-top) left-0 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) translate-x-(--segmented-control-indicator-left)',
  'rounded-control bg-background shadow-sm opacity-0 data-visible:opacity-100',
  'transition-[translate,width] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none',
);

const ITEM = cn(
  SINK,
  '[--sink:0.94]',
  'relative inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-control whitespace-nowrap text-muted-foreground outline-none select-none',
  'not-data-disabled:hover:text-foreground data-checked:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

export const ITEM_CLASSES: Record<SegmentedControlSize, string> = {
  default: cn(ITEM, 'h-control-sm px-4 text-label pointer-fine:px-3'),
  sm: cn(
    ITEM,
    'h-control-xs px-2.5 text-caption font-medium pointer-fine:px-2 [&_svg]:size-3.5',
    'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden',
  ),
};
