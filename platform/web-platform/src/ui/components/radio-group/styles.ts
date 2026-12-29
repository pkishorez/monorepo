import { cn } from '../../foundations/index.ts';

const CIRCLE =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-input bg-transparent outline-none pointer-fine:size-4';

const CHECKED = 'data-checked:border-foreground data-checked:bg-foreground';

const HOVER = 'not-data-disabled:data-unchecked:hover:bg-accent';

const PRESS =
  'press [--press-weight:3] in-[label[data-pressed]]:[--press-weight:0]';

const DOT = cn(
  "before:block before:size-2.5 before:rounded-full before:bg-background before:content-[''] pointer-fine:before:size-1.5",
  'before:scale-25 before:opacity-0',
  'data-checked:before:scale-100 data-checked:before:opacity-100',
  'data-checked:before:transition-[scale,opacity] data-checked:before:duration-350 data-checked:before:ease-land',
  'motion-reduce:before:scale-100 motion-reduce:data-checked:before:transition-none',
);

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

const HIT_AREA =
  'after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 pointer-fine:after:hidden';

export const RADIO_CLASS = cn(
  CIRCLE,
  CHECKED,
  HOVER,
  PRESS,
  DOT,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

export const GROUP_CLASS = 'flex flex-col gap-4 pointer-fine:gap-2';
