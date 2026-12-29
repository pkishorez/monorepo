import { cn } from '../../foundations/index.ts';

const BOX =
  'relative inline-flex size-6 shrink-0 items-center justify-center rounded-[min(var(--radius-sm),25%)] border border-input bg-transparent text-background outline-none pointer-fine:size-4';

const CHECKED =
  'data-checked:border-foreground data-checked:bg-foreground data-indeterminate:border-foreground data-indeterminate:bg-foreground';

const HOVER = 'not-data-disabled:data-unchecked:hover:bg-accent';

const PRESS =
  'press [--press-weight:3] in-[label[data-pressed]]:[--press-weight:0]';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const INVALID =
  'aria-invalid:border-destructive data-invalid:border-destructive aria-invalid:focus-visible:outline-destructive data-invalid:focus-visible:outline-destructive';

const STATE = 'data-disabled:cursor-not-allowed data-disabled:opacity-50';

const TOUCH = 'touch-manipulation [-webkit-tap-highlight-color:transparent]';

const HIT_AREA =
  'after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-1/2 pointer-fine:after:hidden';

export const CHECKBOX_CLASS = cn(
  BOX,
  CHECKED,
  HOVER,
  PRESS,
  FOCUS,
  INVALID,
  STATE,
  TOUCH,
  HIT_AREA,
);

export const INDICATOR_CLASS = cn(
  'flex items-center justify-center',
  '[&_svg]:pointer-events-none [&_svg]:size-4.5 [&_svg]:shrink-0 pointer-fine:[&_svg]:size-3',
  'transition-[opacity,scale] duration-350 ease-land data-ending-style:duration-100 data-ending-style:ease-out',
  'data-starting-style:scale-50 data-ending-style:scale-50 data-ending-style:opacity-0',
  '[&_path]:[stroke-dasharray:24] [&_path]:transition-[stroke-dashoffset] [&_path]:duration-250 [&_path]:ease-out',
  'data-starting-style:[&_path]:[stroke-dashoffset:-24]',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100 motion-reduce:[&_path]:transition-none',
);

export const GROUP_CLASS = 'flex flex-col gap-4 pointer-fine:gap-2';
