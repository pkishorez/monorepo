import { cn } from '../../../foundations/index.ts';

export const SCREEN_CLASS = 'absolute inset-0 outline-none';

export const BACKDROP_CLASS =
  'absolute inset-0 bg-background/60 backdrop-blur-md';

export const STAGE_CLASS = cn(
  'absolute inset-0',
  'data-zoomed:cursor-grab data-dragging:cursor-grabbing',
  'pointer-fine:data-hidden:cursor-none',
);

export const AREA_CLASS = cn(
  'absolute inset-x-4 pointer-fine:inset-x-16',
  'top-[calc(4.5rem+var(--safe-top,env(safe-area-inset-top)))] bottom-[calc(6.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))]',
);

export const TRACK_CLASS = 'absolute inset-0';

export const SLIDE_CLASS = 'absolute top-1/2 left-1/2';

export const VIEW_CLASS = 'size-full origin-center';

export const EDGE_CLASS =
  'pointer-events-none absolute inset-0 ring-1 ring-foreground/20 ring-inset';

export const SLOT_CLASS =
  'pointer-events-none size-full [&>*]:m-0! [&>*]:size-full! [&>*]:max-w-none!';

const FADE = cn(
  'transition-opacity duration-200 ease-out motion-reduce:transition-none',
  'data-hidden:pointer-events-none data-hidden:opacity-0',
);

const PILL = 'rounded-full bg-background/80 backdrop-blur-md';

export const TOP_CLASS = cn(
  'absolute top-[max(0.5rem,var(--safe-top,env(safe-area-inset-top)))] right-[max(0.5rem,var(--safe-right,env(safe-area-inset-right)))] flex gap-1 p-1',
  PILL,
  FADE,
);

export const BOTTOM_CLASS = cn(
  'absolute inset-x-0 bottom-[max(1rem,var(--safe-bottom,env(safe-area-inset-bottom)))] mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-col items-center gap-0.5 px-4 py-1.5 text-center',
  '[&:not(:has(>:not(:empty)))]:hidden',
  'rounded-surface bg-background/80 backdrop-blur-md',
  FADE,
);

export const CAPTION_CLASS = 'line-clamp-2 text-body text-balance empty:hidden';

export const COUNT_CLASS = 'text-caption text-muted-foreground tabular-nums';

const SIDE = cn(
  'absolute top-1/2 hidden -translate-y-1/2 pointer-fine:block',
  PILL,
  FADE,
);
export const PREVIOUS_CLASS = cn(SIDE, 'left-4');
export const NEXT_CLASS = cn(SIDE, 'right-4');

export const BUTTON_CLASS = 'rounded-full';
