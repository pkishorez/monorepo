import { SINK } from '../../components/shared/index.ts';
import { cn } from '../../foundations/index.ts';

export const BAR_CLASS =
  'flex shrink-0 items-center gap-3 bg-background keyboard-open:hidden pt-2 pr-[calc(1rem+var(--safe-right))] pb-[max(0.75rem,var(--safe-bottom))] pl-[calc(1rem+var(--safe-left))]';

export const GROUP_CLASS =
  'relative isolate mr-auto flex h-16 min-w-0 shrink items-center overflow-x-auto overscroll-x-contain rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-popup touch-none data-single:p-0 [scrollbar-width:none] data-overflows:touch-pan-x [&::-webkit-scrollbar]:hidden';

export const PILL_CLASS =
  'pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-background shadow-sm in-data-single:top-0 in-data-single:bottom-0 in-data-single:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-dragging:transition-none motion-reduce:transition-none';

const TAB_BASE = cn(
  SINK,
  '[--sink:0.9] relative grid place-items-center text-muted-foreground outline-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:text-foreground [&_svg]:size-6 [&_svg]:shrink-0',
);

export const ITEM_CLASS = `${TAB_BASE} h-full w-18 min-w-14 shrink rounded-full focus-visible:-outline-offset-2 in-data-single:w-21`;

export const CIRCLE_CLASS =
  'grid size-16 flex-none place-items-center rounded-full border-(length:--hairline) border-border bg-muted shadow-popup';

export const CIRCLE_ITEM_CLASS = `${TAB_BASE} size-full rounded-full aria-[current=page]:bg-background aria-[current=page]:shadow-sm`;

export const BADGE_CLASS =
  'pointer-events-none absolute -top-1 -right-1.5 flex rounded-full ring-2 ring-background';

export const ICON_CLASS = 'relative grid place-items-center';
