import { cn } from '../../foundations/index.ts';

export const DIM =
  'bg-transparent bg-[linear-gradient(oklch(0_0_0/0.5),oklch(0_0_0/0.5))] backdrop-blur-[6px]';

export const DIM_HIDDEN = 'opacity-0 backdrop-blur-[0px]';

export const DIM_FADE = 'transition-[opacity,backdrop-filter]';

export const CONTROL = cn(
  'flex h-control w-full min-w-0 items-center gap-2 rounded-control border border-input bg-transparent px-3 text-control pointer-fine:gap-1.5 pointer-fine:px-2.5',
  'transition-[color,background-color,border-color] duration-150 ease-out',
  'outline-none placeholder:text-muted-foreground',
  'focus-visible:border-ring focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring',
  'aria-invalid:border-destructive aria-invalid:outline-destructive data-invalid:border-destructive data-invalid:outline-destructive',
  'data-disabled:cursor-not-allowed data-disabled:opacity-50 disabled:cursor-not-allowed disabled:opacity-50',
);

/** For what is tapped but is no Button: under a finger it sinks, to `--sink`, 97% unless set. */
export const SINK =
  'transition-[color,background-color,scale] duration-150 ease-out motion-safe:pointer-coarse:active:scale-[var(--sink,0.97)] pointer-coarse:active:duration-75';

/** For a row that also starts a scroll: it waits a moment before it sinks. */
export const ROW_PRESS = cn(
  SINK,
  'pointer-coarse:active:delay-50 pointer-coarse:not-active:duration-300',
  'hover:bg-foreground/5 pointer-fine:active:bg-foreground/8',
);

export const POPUP = cn(
  'flex max-h-(--available-height) min-w-48 flex-col overflow-y-auto overscroll-contain rounded-surface border border-border bg-popover p-1 text-popover-foreground shadow-popup outline-none',
  'origin-(--transform-origin) transition-[opacity,scale] duration-200 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-150 data-ending-style:ease-in',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
);

export const ITEM = cn(
  SINK,
  'relative flex min-h-item shrink-0 cursor-default items-center gap-2 rounded-control px-3 text-control outline-none select-none',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  'data-highlighted:bg-foreground/5',
  'data-disabled:pointer-events-none data-disabled:opacity-50',
  '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  'pointer-fine:gap-1.5 pointer-fine:px-2',
);

/** Its top corners are the tab bar's, 32px, whatever the theme: both are held in the hand. */
export const SHEET =
  'relative mx-auto flex max-h-[calc(100dvh-3rem)] w-full max-w-lg flex-col rounded-t-[2rem] border border-b-0 border-border bg-popover pt-2.5 text-popover-foreground shadow-popup outline-none after:pointer-events-none after:absolute after:-inset-x-px after:top-[calc(100%-1px)] after:h-dvh after:border-x after:border-border after:bg-popover';

export const SHEET_BODY =
  '[--surface:var(--popover)] [--surface-gutter:1.25rem] [--surface-pad:1rem] flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(1rem,var(--safe-bottom))]';

export const SHEET_GRIP =
  'mx-auto h-1 w-9 shrink-0 rounded-full bg-muted-foreground/40';

export const ACTIONS = 'flex flex-col gap-2 sm:flex-row sm:justify-end';
