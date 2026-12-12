import { cn } from '../../foundations/index.ts';

export const ROOT_CLASS = 'flex min-h-0 min-w-0 flex-col';

export const VIEWPORT_CLASS =
  'size-full min-h-0 flex-1 overscroll-contain rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export const SCROLLBAR_CLASS = cn(
  'flex touch-none p-0.5 select-none',
  'opacity-0 transition-opacity duration-150 ease-out data-visible:opacity-100',
  'data-[orientation=vertical]:w-2.5 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col',
);

export const THUMB_CLASS = cn(
  'rounded-full bg-muted-foreground/40 transition-colors duration-150',
  'hover:bg-muted-foreground/60 data-dragging:bg-muted-foreground/60',
  'data-[orientation=vertical]:w-full data-[orientation=horizontal]:h-full',
);
