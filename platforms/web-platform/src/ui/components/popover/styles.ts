import { cn } from '../../foundations/index.ts';
import { POPUP } from '../../shared/index.ts';

export const TRIGGER_LIFT_CLASS = 'relative data-open:z-lifted';

export const CONTENT_CLASS = cn(
  POPUP,
  'w-72 max-w-(--available-width) gap-3 p-4',
  '[--surface:var(--popover)] [--surface-gutter:1rem] [--surface-pad:0.75rem] [--surface-top:-0.25rem]',
  'has-[>[data-slot=command]]:p-0 [&>[data-slot=command]]:rounded-none [&>[data-slot=command]]:border-0 [&>[data-slot=command]]:bg-transparent',
);

export const TITLE_CLASS = 'text-label';

export const DESCRIPTION_CLASS = 'text-caption text-muted-foreground';
