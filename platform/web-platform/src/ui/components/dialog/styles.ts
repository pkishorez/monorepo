import { cn } from '../../foundations/index.ts';
import {
  ACTIONS,
  DIM,
  DIM_FADE,
  SHEET,
  SHEET_BODY,
  SHEET_GRIP,
} from '../shared/index.ts';

const PARTS =
  '[&>[data-slot=dialog-actions]]:mt-2 [&>[data-slot=dialog-description]]:-mt-3';

export const LAYER_CLASS = 'pointer-events-auto contents';

export const BACKDROP_CLASS = cn(
  'fixed inset-0 touch-none',
  DIM,
  DIM_FADE,
  'duration-250 ease-out',
  'data-starting-style:opacity-0 data-starting-style:backdrop-blur-[0px] data-ending-style:opacity-0 data-ending-style:backdrop-blur-[0px] data-ending-style:duration-200',
);

export const SHEET_BACKDROP_CLASS = cn(
  'fixed inset-0 touch-none opacity-(--sheet-shown,1)',
  DIM,
  DIM_FADE,
  'duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-held:not-data-ending-style:transition-none',
  'data-starting-style:opacity-0 data-starting-style:backdrop-blur-[0px] data-ending-style:opacity-0 data-ending-style:backdrop-blur-[0px] data-ending-style:duration-200',
);

export const SHEET_CONTENT_CLASS = cn(
  'fixed inset-x-0 bottom-0 mx-auto flex max-h-[calc(100dvh-3rem)] w-full max-w-lg flex-col outline-none',
  'transition-[translate,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)]',
  'data-starting-style:translate-y-full data-ending-style:translate-y-full data-ending-style:duration-200',
  'motion-reduce:data-starting-style:translate-y-0 motion-reduce:data-starting-style:opacity-0 motion-reduce:data-ending-style:translate-y-0 motion-reduce:data-ending-style:opacity-0',
);

export const CONTENT_CLASS = cn(
  'fixed inset-x-0 top-0 bottom-(--keyboard-inset,0px) m-auto flex h-fit max-h-[calc(100dvh-var(--keyboard-inset,0px)-2rem)] w-[calc(100vw-2rem)] max-w-md flex-col gap-4 overflow-y-auto overscroll-contain rounded-sheet border border-border bg-popover p-6 pt-5 text-popover-foreground shadow-popup outline-none',
  '[--surface:var(--popover)] [--surface-gutter:1.5rem] [--surface-pad:1rem] [--surface-top:-0.5rem]',
  'transition-[opacity,scale] duration-250 ease-out',
  'data-starting-style:scale-96 data-starting-style:opacity-0',
  'data-ending-style:scale-96 data-ending-style:opacity-0 data-ending-style:duration-200',
  'motion-reduce:data-starting-style:scale-100 motion-reduce:data-ending-style:scale-100',
  PARTS,
);

export const TOP_CLASS = cn(
  CONTENT_CLASS,
  'max-sm:pointer-coarse:top-[max(1rem,var(--safe-top))] max-sm:pointer-coarse:bottom-auto max-sm:pointer-coarse:my-0',
  'max-sm:pointer-coarse:max-h-[calc(100dvh-max(1rem,var(--safe-top))-max(1rem,var(--safe-bottom)))]',
  'max-sm:pointer-coarse:data-typing:not-keyboard-open:max-h-[calc(56svh-max(1rem,var(--safe-top)))]',
  'max-sm:pointer-coarse:keyboard-open:max-h-[calc(100dvh-max(1rem,var(--safe-top))-var(--keyboard-height)-1rem)]',
);

export const SHEET_CLASS = cn(SHEET, 'min-h-0');

export const SHEET_BODY_CLASS = cn(SHEET_BODY, PARTS);

export const GRIP_CLASS = SHEET_GRIP;

export const TITLE_CLASS = 'min-w-0 py-1.5 pr-11 text-lede';

export const CLOSE_ROW_CLASS =
  'pointer-events-none sticky top-0 z-lifted order-first -mb-14 flex h-10 shrink-0 items-center justify-end';

export const CLOSE_CLASS =
  'pointer-events-auto text-muted-foreground pointer-fine:hover:text-foreground';

export const DESCRIPTION_CLASS = 'text-body text-muted-foreground';

export const BAR_CLASS =
  'sticky -top-5 z-sticky -mx-6 -mt-5 flex items-center justify-between gap-3 bg-popover pt-5 pr-16 pb-2 pl-6 [&>[data-slot=dialog-title]]:pr-0';

export const ACTIONS_CLASS = ACTIONS;
