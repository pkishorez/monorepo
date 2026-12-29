import { cn } from '../../foundations/index.ts';

const TRACK =
  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-transparent outline-none pointer-fine:h-5 pointer-fine:w-9';

const COLOR =
  'data-unchecked:bg-muted-foreground/35 data-checked:bg-foreground not-data-disabled:data-checked:hover:bg-foreground/90 not-data-disabled:data-unchecked:hover:bg-muted-foreground/45';

const MOTION =
  'transition-[background-color,border-color] duration-200 ease-out';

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
  'pointer-events-none block size-5 rounded-full bg-background shadow-sm pointer-fine:size-4',
  'data-checked:translate-x-5 pointer-fine:data-checked:translate-x-4',
  'rtl:data-checked:-translate-x-5 rtl:pointer-fine:data-checked:-translate-x-4',
  'transition-[translate] duration-200 ease-out motion-reduce:transition-none',
);

export const ROW_CLASS = cn(
  'flex min-h-14 cursor-pointer items-center gap-3 py-2 select-none',
  'transition-colors duration-150 ease-out not-data-disabled:hover:bg-foreground/5 not-data-disabled:active:bg-foreground/8',
  'data-disabled:cursor-not-allowed',
  TOUCH,
  '[-webkit-touch-callout:none]',
);

export const ROW_TITLE_CLASS =
  'block truncate text-control in-data-disabled:text-muted-foreground';

export const ROW_CAPTION_CLASS =
  'block text-caption text-pretty text-muted-foreground';
