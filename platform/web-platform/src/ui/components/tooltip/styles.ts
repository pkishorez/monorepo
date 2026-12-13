import { cn } from '../../foundations/index.ts';

export const CONTENT_CLASS = cn(
  'max-w-64 rounded-inset bg-foreground px-2.5 py-1 text-caption text-balance text-background',
  'origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'data-instant:transition-none',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

export const SHORTCUT_CLASS = 'ms-2 opacity-70';
