import { cn } from '../../foundations/index.ts';

const TRACK =
  'relative inline-flex h-7.5 w-13 shrink-0 items-center rounded-full border-2 border-transparent outline-none pointer-fine:h-5 pointer-fine:w-9';

const COLOR =
  'data-unchecked:bg-muted-foreground/35 data-checked:bg-foreground not-data-disabled:data-checked:hover:bg-foreground/90 not-data-disabled:data-unchecked:hover:bg-muted-foreground/45';

const MOTION =
  'transition-[background-color,border-color,scale] duration-250 pointer-fine:duration-150 [transition-timing-function:var(--ease-in-out),var(--ease-in-out),var(--ease-out)] motion-safe:pointer-coarse:data-pressed:scale-92 motion-safe:in-[label[data-pressed]]:scale-100';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

const HIT_AREA =
  'after:absolute after:-inset-x-0.5 after:top-1/2 after:h-11 after:-translate-y-1/2 pointer-fine:after:hidden';

export const SWITCH_CLASS = cn(
  TRACK,
  COLOR,
  MOTION,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

export const THUMB_CLASS = cn(
  'pointer-events-none block h-6.5 w-6.5 rounded-full bg-background shadow-sm pointer-fine:size-4',
  'translate-x-0 data-checked:translate-x-5.5 pointer-fine:data-checked:translate-x-4',
  'rtl:data-checked:-translate-x-5.5 rtl:pointer-fine:data-checked:-translate-x-4',
  'transition-[translate] duration-250 pointer-fine:duration-150 ease-in-out motion-reduce:transition-none',
);
