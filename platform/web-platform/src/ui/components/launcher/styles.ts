import { cn } from '../../foundations/index.ts';
import { DIM } from '../shared/index.ts';

export const LARGE = '(min-width: 48rem)';

export const FRAME_CLASS = 'pointer-events-none fixed inset-0 z-overlay';

export const SIDE_FRAME_CLASS = cn(
  FRAME_CLASS,
  'inset-3 drop-shadow-[0_12px_32px_oklch(0_0_0/0.18)]',
);

export const DIM_CLASS = cn(
  'absolute inset-0',
  DIM,
  'data-open:pointer-events-auto',
);

export const BOX_CLASS =
  'pointer-events-auto absolute inset-0 isolate outline-none will-change-transform';

export const SCREEN_CONTENT_CLASS =
  'keyboard-room absolute inset-0 flex flex-col bg-background pt-[var(--safe-top,env(safe-area-inset-top))] text-foreground';

export const SIDE_CONTENT_CLASS =
  'keyboard-room absolute inset-y-0 right-0 flex flex-col overflow-hidden rounded-sheet border border-border bg-background text-foreground';

export const ROW_CLASS = 'flex h-14 shrink-0 items-center gap-1 px-1.5';

export const HEAD_SLOT_CLASS = 'flex min-w-0 flex-1 items-center gap-1';

export const BODY_CLASS = 'relative flex min-h-0 flex-1 flex-col';

export const DOCK_CLASS = 'relative shrink-0';

export const HANDLE_CLASS = cn(
  'absolute inset-y-0 left-0 w-2 cursor-col-resize outline-none',
  'after:absolute after:inset-y-4 after:left-0.5 after:w-0.5 after:rounded-full after:bg-transparent after:transition-colors after:duration-150',
  'hover:after:bg-border focus-visible:after:bg-ring data-resizing:after:bg-ring',
);
