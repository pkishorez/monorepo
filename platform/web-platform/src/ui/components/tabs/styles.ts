import { cn } from '../../foundations/index.ts';

export type TabsLook = {
  readonly frame: string;
  readonly list: string;
  readonly indicator: string;
  readonly tab: string;
  readonly selected: string;
};

export type TabsVariant = 'line' | 'pill' | 'highlight';

const LIST = cn(
  'group/tabs-list relative flex min-w-0 grow overflow-x-auto overflow-y-hidden overscroll-x-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  '[mask-image:linear-gradient(to_right,transparent,black_var(--tabs-fade-left,0px),black_calc(100%-var(--tabs-fade-right,0px)),transparent)]',
);

const MOVES =
  'duration-200 ease-in-out group-data-tracking/tabs-list:transition-none motion-reduce:transition-none';

const INDICATOR = cn(
  'pointer-events-none absolute left-0 w-0 opacity-0 data-visible:opacity-100',
  'transition-[translate,width,opacity]',
  MOVES,
);

const TAB = cn(
  'relative inline-flex shrink-0 grow items-center justify-center gap-2 text-label whitespace-nowrap text-muted-foreground select-none outline-none',
  'not-data-disabled:hover:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

const SELECTED = cn(
  'pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-[inherit] rounded-[inherit] [padding:inherit]',
  '[clip-path:inset(0_var(--tab-clip-right,100%)_0_var(--tab-clip-left,0px)_round_var(--tab-clip-round,0px))]',
  'transition-[clip-path]',
  MOVES,
);

export const TABS_LOOKS: Record<TabsVariant, TabsLook> = {
  line: {
    frame: 'flex shadow-[inset_0_-1px_0_var(--border)]',
    list: LIST,
    indicator: cn(
      INDICATOR,
      'inset-y-0 bg-muted',
      'after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-foreground',
    ),
    tab: cn(TAB, 'h-control rounded-control px-4 pointer-fine:px-3'),
    selected: cn(SELECTED, 'text-foreground'),
  },
  pill: {
    frame: 'inline-flex max-w-full rounded-full bg-muted px-1 py-0.5',
    list: cn(LIST, 'gap-1 py-0.5'),
    indicator: cn(
      INDICATOR,
      'inset-y-0.5 rounded-full bg-background shadow-sm',
    ),
    tab: cn(
      TAB,
      'h-control-sm rounded-full px-4 [--tab-clip-round:9999px] pointer-fine:px-3',
      'after:absolute after:inset-x-0 after:-inset-y-0.5 pointer-fine:after:hidden',
    ),
    selected: cn(SELECTED, 'text-foreground'),
  },
  highlight: {
    frame: 'inline-flex max-w-full',
    list: cn(LIST, 'gap-1 py-0.5'),
    indicator: cn(INDICATOR, 'inset-y-0.5 rounded-full bg-primary'),
    tab: cn(
      TAB,
      'h-control-sm rounded-full px-4 [--tab-clip-round:9999px] pointer-fine:px-3',
      'after:absolute after:inset-x-0 after:-inset-y-0.5 pointer-fine:after:hidden',
    ),
    selected: cn(SELECTED, 'text-primary-foreground'),
  },
};

export const TOP_CLASS = cn(
  'sticky top-(--surface-top,0px) z-sticky flex flex-none flex-col',
  'before:absolute before:-inset-x-(--surface-gutter,0px) before:-top-(--surface-pad,0px) before:bottom-0 before:bg-(--surface,var(--background))',
  'after:pointer-events-none after:absolute after:-inset-x-(--surface-gutter,0px) after:top-full after:h-3 after:bg-linear-to-b after:from-(--surface,var(--background)) after:to-transparent',
  '[:not([data-tabs])>&]:contents [:not([data-tabs])>&]:before:hidden [:not([data-tabs])>&]:after:hidden',
);

export const PANELS_CLASS =
  '[contain:inline-size] flex items-start overflow-x-auto overflow-y-hidden overscroll-x-none snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [touch-action:pan-y_pinch-zoom]';

export const FILL_CLASS = 'group/tabs min-h-0 flex-1';

export const FILL_PANELS_CLASS =
  'min-h-0 flex-1 items-stretch border-t-(length:--hairline) border-transparent transition-[border-color] duration-150 data-under:border-border group-has-data-[variant=line]/tabs:border-transparent';

export const FILL_PANEL_CLASS =
  'min-h-0 overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]';

const PANEL =
  'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export const PANEL_CLASS = PANEL;

export const SWIPE_PANEL_CLASS = cn(
  PANEL,
  'w-full shrink-0 snap-start snap-always [touch-action:pan-y_pinch-zoom]',
);
