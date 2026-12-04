import { cn } from '../../foundations/index.ts';

/*
 * Every class SegmentedControl draws with. Its options sit in a muted
 * track, and the checked one on a pill of the page's color, as a pill
 * Tabs row does: the pill is drawn once, behind every option, and slides
 * to the checked one in 200ms on the ease-out curve, moving and changing
 * width only. It is placed at once the first time, and under reduced
 * motion. The track's 2px around the options makes the whole control as
 * tall as a field beside it.
 *
 * Two sizes. `default` options are 40px under a thumb and 32px under a
 * mouse, so the control is 44px and 36px, a field's. `sm`, for a small
 * setting under something larger, as in a popover, is 28px everywhere,
 * with an invisible band that makes each target 44px tall on touch.
 */

export type SegmentedControlSize = 'default' | 'sm';

/** The track the options sit in. */
export const ROOT_CLASS =
  'relative isolate inline-flex max-w-full items-center gap-0.5 rounded-lg bg-muted p-0.5 data-disabled:opacity-50';

/** The pill behind the checked option. */
export const INDICATOR_CLASS = cn(
  'pointer-events-none absolute top-(--segmented-control-indicator-top) left-0 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) translate-x-(--segmented-control-indicator-left)',
  'rounded-md bg-background shadow-sm opacity-0 data-visible:opacity-100',
  'transition-[translate,width] duration-200 ease-out data-[activation-direction=none]:transition-none motion-reduce:transition-none',
);

const ITEM = cn(
  'relative inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md whitespace-nowrap text-muted-foreground outline-none select-none',
  'transition-[color] duration-150 ease-out not-data-disabled:hover:text-foreground data-checked:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

/** One option, by the control's size. */
export const ITEM_CLASSES: Record<SegmentedControlSize, string> = {
  default: cn(ITEM, 'h-control-sm px-4 text-label pointer-fine:px-3'),
  sm: cn(
    ITEM,
    'h-control-xs px-2.5 text-caption font-medium pointer-fine:px-2 [&_svg]:size-3.5',
    'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden',
  ),
};
