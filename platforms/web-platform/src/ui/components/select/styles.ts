import { cn } from '../../foundations/index.ts';
import { CONTROL, ITEM, POPUP } from '../../shared/index.ts';

export const TRIGGER_CLASS = cn(
  CONTROL,
  'cursor-default justify-between text-start select-none',
  'relative aria-expanded:z-lifted aria-expanded:bg-background',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
);

export const CHEVRON_CLASS =
  'pointer-events-none size-4 shrink-0 text-muted-foreground';

export const VALUE_CLASS =
  'min-w-0 flex-1 truncate data-placeholder:text-muted-foreground';

export const CONTENT_CLASS = cn(POPUP, 'min-w-(--anchor-width)');

export const ITEM_CLASS = cn(ITEM, 'pe-2 pointer-fine:pe-1.5');

export const INDICATOR_CLASS = 'ms-auto flex items-center';

export const LABEL_CLASS =
  'w-fit text-label text-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50';

export const GROUP_LABEL_CLASS =
  'px-3 pt-2 pb-1 text-caption text-muted-foreground pointer-fine:px-2';

export const SEPARATOR_CLASS = '-mx-1 my-1 h-px shrink-0 bg-border';
