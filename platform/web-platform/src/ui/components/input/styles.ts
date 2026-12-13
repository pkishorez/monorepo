import { cn } from '../../foundations/index.ts';
import { CONTROL } from '../shared/index.ts';

const NO_NATIVE_CLEAR = '[&::-webkit-search-cancel-button]:appearance-none';

export const INPUT_CLASS = cn(CONTROL, NO_NATIVE_CLEAR);

export const BARE_INPUT_CLASS = cn(
  'h-full w-full min-w-0 flex-1 bg-transparent text-control text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed',
  NO_NATIVE_CLEAR,
);

export const TEXTAREA_CLASS = cn(
  CONTROL,
  'h-auto min-h-24 items-start py-2.5 pointer-fine:py-1.5',
);

export const INPUT_GROUP_CLASS = cn(
  CONTROL,
  'cursor-text text-muted-foreground',
  'has-[input:focus-visible]:border-ring has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-1 has-[input:focus-visible]:outline-ring',
  'has-aria-invalid:border-destructive has-aria-invalid:outline-destructive',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
);

export const INPUT_CLEAR_CLASS = cn(
  '-me-3 flex h-full w-11 shrink-0 cursor-default items-center justify-center rounded-control text-muted-foreground',
  'transition-[color,background-color] duration-150 ease-out',
  'hover:bg-foreground/5 hover:text-foreground active:text-foreground',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'pointer-fine:-me-1.5 pointer-fine:size-6 pointer-fine:rounded-inset',
);
