import { cn } from '../../foundations/index.ts';
import { DIM } from '../../components/shared/index.ts';

export const ROOT_CLASS = 'pointer-events-none fixed inset-0 z-overlay';

export const DIM_CLASS = cn('absolute inset-0 hidden md:block', DIM);

export const PAGE_CLASS = cn(
  'absolute inset-0 flex touch-pan-x touch-pan-y flex-col overflow-hidden bg-background text-foreground outline-none',
  'pt-[var(--safe-top,env(safe-area-inset-top))]',
  'md:inset-x-8 md:inset-y-6 md:mx-auto md:max-w-5xl md:rounded-sheet md:border md:border-border md:pt-0 md:shadow-sheet',
  'data-minimized:pointer-events-none data-closing:pointer-events-none',
);

export const BAND_CLASS = 'shrink-0 bg-black md:bg-transparent md:px-6 md:pt-6';

export const STAGE_CLASS =
  'mx-auto aspect-video w-full md:max-w-[calc((100dvh-3rem-14rem)*16/9)] md:rounded-card';

export const DETAILS_CLASS = cn(
  'min-h-0 flex-1 overflow-y-auto overscroll-contain',
  'px-4 pt-3 pb-[calc(1.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))] md:px-6 md:pt-4 md:pb-6',
);

export const HEAD_CLASS = 'flex flex-col gap-1 pb-4';

export const TITLE_CLASS = 'text-lede font-semibold text-pretty';

export const LINE_CLASS = 'text-label text-muted-foreground';

export const BOX_CLASS = cn(
  'pointer-events-auto absolute touch-pan-x touch-pan-y overflow-hidden bg-black will-change-transform',
  'data-minimized:pointer-events-none data-closing:pointer-events-none',
);

export const PLAYER_CLASS = 'size-full *:size-full *:object-contain';

export const CHEVRON_CLASS =
  'absolute top-2 left-2 rounded-full bg-background/80 backdrop-blur-md';

export const MINI_CLASS = cn(
  'pointer-events-auto absolute inset-x-2 flex touch-pan-x touch-pan-y items-center gap-1 rounded-surface bg-popover p-2 text-popover-foreground shadow-sheet',
  'bottom-[calc(0.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))]',
  'md:inset-x-auto md:right-4 md:bottom-4 md:w-80 md:flex-col md:items-stretch md:gap-2',
  'data-full:pointer-events-none data-closing:pointer-events-none',
);

export const OPEN_CLASS = cn(
  'flex min-w-0 flex-1 items-center gap-3 rounded-control text-left outline-none [-webkit-tap-highlight-color:transparent]',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  'md:flex-col md:items-stretch md:gap-2',
);

export const SLOT_CLASS =
  'aspect-video h-12 shrink-0 rounded-inset md:h-auto md:w-full';

export const WORDS_CLASS = 'flex min-w-0 flex-1 flex-col md:pr-20 md:pl-1';

export const MINI_TITLE_CLASS = 'truncate text-label font-medium';

export const MINI_LINE_CLASS = 'truncate text-caption text-muted-foreground';

export const BUTTONS_CLASS =
  'flex shrink-0 items-center md:absolute md:right-2 md:bottom-2';
