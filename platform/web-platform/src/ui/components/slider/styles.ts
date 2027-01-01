import { cn } from '../../foundations/index.ts';

const MOVES =
  'duration-200 ease-out in-data-dragging:transition-none motion-reduce:transition-none';

export const ROOT_CLASS = 'w-full data-disabled:opacity-50';

export const CONTROL_CLASS =
  'relative flex h-11 w-full cursor-pointer touch-none items-center px-3 select-none data-disabled:cursor-not-allowed pointer-fine:h-9';

export const TRACK_CLASS = 'h-1.5 w-full rounded-full bg-foreground/12';

export const INDICATOR_CLASS = cn(
  'h-full rounded-full bg-foreground transition-[width]',
  MOVES,
);

export const STOP_CLASS =
  'pointer-events-none absolute top-1/2 size-1 -translate-1/2 rounded-full bg-foreground/40 data-passed:bg-background/70';

export const THUMB_CLASS = cn(
  'top-1/2 size-6.5 rounded-full bg-background shadow-sm ring-(length:--hairline) ring-border transition-[left] dark:bg-foreground pointer-fine:size-5',
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
  MOVES,
);
