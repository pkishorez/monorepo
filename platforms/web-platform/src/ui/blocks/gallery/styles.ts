import { cn } from '../../foundations/index.ts';

export const ITEM_CLASS = cn(
  'cursor-zoom-in [-webkit-tap-highlight-color:transparent]',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'data-shown:invisible',
);

export const DIALOG_CLASS =
  'fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground outline-none';

export const ZONE_CLASS =
  'absolute inset-0 touch-none overflow-hidden select-none';
