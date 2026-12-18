import { cn } from '../../foundations/index.ts';

export const FRAME_CLASS =
  'pointer-events-none fixed inset-0 m-0 size-auto max-h-none max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground';

export const SHEET_CLASS =
  'pointer-events-auto absolute flex flex-col bg-popover text-popover-foreground outline-none will-change-transform data-away:pointer-events-none';

export const PHONE_CLASS = cn(
  'inset-x-0 bottom-0 h-[calc(100dvh-3rem)] rounded-t-[2rem] border border-b-0 border-border shadow-lg',
  'after:pointer-events-none after:absolute after:-inset-x-px after:top-[calc(100%-1px)] after:h-dvh after:border-x after:border-border after:bg-popover',
);

export const COLUMN_CLASS =
  'inset-y-0 right-0 w-(--tray-column) border-l border-border [--tray-column:25rem]';

export const ZONE_CLASS = 'flex min-h-0 flex-1 flex-col';

export const HEAD_CLASS = 'flex h-14 shrink-0 items-center gap-1 pr-2 pl-4';

export const HEAD_SLOT_CLASS = 'flex min-w-0 flex-1 items-center gap-2';

export const BODY_CLASS = 'relative flex min-h-0 flex-1 flex-col';

export const SCROLL_CLASS =
  'min-h-0 flex-1 scroll-pb-(--tray-under) overflow-y-auto overscroll-contain pb-(--tray-under)';

export const DRAWER_DIM_CLASS =
  'pointer-events-auto absolute inset-0 bg-black/40 max-md:rounded-t-[2rem]';

export const DRAWER_CLASS =
  'pointer-events-auto absolute bottom-0 flex flex-col border-border bg-popover text-popover-foreground outline-none will-change-transform';

export const DRAWER_PHONE_CLASS =
  'inset-x-0 top-2 rounded-t-[2rem] border-t shadow-lg';

export const DRAWER_COLUMN_CLASS = 'inset-x-0 top-0';

export const REST_CLASS = cn(
  'pointer-events-auto absolute right-3 bottom-[max(0.75rem,var(--safe-bottom,env(safe-area-inset-bottom)))] flex',
  'transition-[opacity,scale] duration-200 ease-out data-away:pointer-events-none data-away:scale-96 data-away:opacity-0 motion-reduce:data-away:scale-100',
);
