import { cn } from '../../foundations/index.ts';
import { SINK } from '../shared/index.ts';

export const TRIGGER_CLASS = cn(
  SINK,
  'group/collapsible relative flex max-w-full min-w-0 items-center gap-1.5 rounded-inset text-start text-caption text-muted-foreground outline-none select-none',
  'not-data-disabled:hover:text-foreground data-open:text-foreground',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

export const CHEVRON_CLASS = 'group-data-open/collapsible:rotate-90';

export const PANEL_CLASS = 'min-w-0';
