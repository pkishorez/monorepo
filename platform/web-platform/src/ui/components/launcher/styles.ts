import { cn } from '../../foundations/index.ts';

export const LARGE = '(min-width: 48rem)';

export const FRAME_CLASS = cn(
  'pointer-events-none fixed inset-0 z-overlay',
  'md:inset-3 md:drop-shadow-[0_12px_32px_oklch(0_0_0/0.18)]',
);

export const BOX_CLASS =
  'pointer-events-auto absolute inset-0 isolate outline-none will-change-transform';

export const SURFACE_CLASS = 'absolute inset-0 bg-background';

export const FILL_CLASS = 'absolute inset-0 bg-primary';

export const CONTENT_CLASS = cn(
  'absolute inset-y-0 right-0 flex flex-col overflow-hidden bg-background text-foreground will-change-transform',
  'pt-[var(--safe-top,env(safe-area-inset-top))]',
  'md:rounded-sheet md:border md:border-border md:pt-0',
);

export const HEAD_CLASS =
  'relative flex h-14 shrink-0 touch-pan-x items-center gap-1 pr-14 pl-1.5';

export const HEAD_SLOT_CLASS = 'flex min-w-0 flex-1 items-center gap-1';

export const BODY_CLASS = 'relative flex min-h-0 flex-1 flex-col';

export const DOCK_CLASS = 'relative shrink-0';

export const CLOSE_CLASS = cn(
  'absolute top-1.5 right-1.5 size-11 rounded-full outline-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'transition-[background-color] duration-150 ease-out pointer-fine:hover:bg-foreground/5',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
);

export const EDGE_CLASS = 'absolute inset-y-14 left-0 w-5 md:hidden';

export const HANDLE_CLASS = cn(
  'absolute inset-y-0 left-0 hidden w-2 cursor-col-resize outline-none md:block',
  'after:absolute after:inset-y-4 after:left-0.5 after:w-0.5 after:rounded-full after:bg-transparent after:transition-colors after:duration-150',
  'hover:after:bg-border focus-visible:after:bg-ring data-resizing:after:bg-ring',
);

export const CROSS_CLASS =
  'pointer-events-none absolute top-0 left-0 size-6 will-change-transform';

export const CROSS_ICON_CLASS = 'absolute inset-0 size-6';

export const BUTTON_CLASS = cn(
  'fixed z-overlay size-14 rounded-full outline-none select-none',
  'right-[calc(1rem+var(--safe-right,env(safe-area-inset-right)))] bottom-[calc(1rem+var(--safe-bottom,env(safe-area-inset-bottom)))]',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'transition-[background-color] duration-150 ease-out pointer-fine:hover:bg-primary-foreground/10',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'data-open:pointer-events-none',
);
