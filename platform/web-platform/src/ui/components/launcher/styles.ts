import { cn } from '../../foundations/index.ts';
import { DIM, SHEET_GRIP } from '../shared/index.ts';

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

export const ROOM_CLASS =
  'absolute inset-x-0 bottom-0 top-[var(--safe-top,env(safe-area-inset-top))]';

export const BOX_CLASS =
  'pointer-events-auto absolute inset-0 isolate outline-none will-change-transform';

export const SURFACE_CLASS = 'absolute inset-0 bg-background';

export const SHEET_CONTENT_CLASS =
  'absolute inset-x-0 bottom-0 isolate flex flex-col text-foreground';

export const SIDE_CONTENT_CLASS =
  'absolute inset-y-0 right-0 flex flex-col overflow-hidden rounded-sheet border border-border bg-background text-foreground';

export const HEAD_CLASS =
  'relative z-stack flex shrink-0 flex-col bg-background will-change-transform';

export const HEAD_ZONE_CLASS = 'flex flex-col';

export const GRIP_CLASS = cn(SHEET_GRIP, 'mt-2');

export const ROW_CLASS = 'flex h-14 items-center gap-1 px-1.5';

export const HEAD_SLOT_CLASS = 'flex min-w-0 flex-1 items-center gap-1';

export const BODY_CLASS = 'relative flex min-h-0 flex-1 flex-col';

export const DOCK_CLASS = 'relative shrink-0';

export const HANDLE_CLASS = cn(
  'absolute inset-y-0 left-0 w-2 cursor-col-resize outline-none',
  'after:absolute after:inset-y-4 after:left-0.5 after:w-0.5 after:rounded-full after:bg-transparent after:transition-colors after:duration-150',
  'hover:after:bg-border focus-visible:after:bg-ring data-resizing:after:bg-ring',
);
