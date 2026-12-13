export const WIDE = '(min-width: 48rem)';

export const FRAME_CLASS =
  'relative flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground md:flex-row';

export const PANELS_CLASS =
  'relative order-first min-h-0 min-w-0 flex-1 md:order-none';

export const PANEL_CLASS = 'absolute inset-0 flex flex-col';

export const ROOM_CLASS = 'pb-(--tab-bar-room)';

export const NAV_CLASS =
  'relative flex shrink-0 items-stretch border-t-(length:--hairline) border-border bg-background pt-1 pr-[calc(0.375rem+env(safe-area-inset-right))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[calc(0.375rem+env(safe-area-inset-left))] md:w-22 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:pt-[calc(0.75rem+env(safe-area-inset-top))] md:pr-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pl-0';

export const START_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:flex-none md:flex-col md:gap-1 md:overflow-visible [&::-webkit-scrollbar]:hidden';

export const END_CLASS = 'flex shrink-0 md:mt-auto md:flex-col md:gap-1';

export const TAB_CLASS =
  'group/tab relative isolate flex w-20 flex-none flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-muted-foreground outline-none select-none touch-manipulation transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] before:absolute before:inset-0.5 before:-z-10 before:rounded-xl before:bg-transparent before:transition-colors before:duration-150 before:ease-out hover:text-foreground hover:before:bg-foreground/5 active:before:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground aria-[current=page]:before:bg-foreground/8 md:mx-1 md:w-auto md:px-0.5';

export const PILL_CLASS =
  'relative grid h-7 w-14 place-items-center [&_svg]:size-5 [&_svg]:shrink-0';

export const LABEL_CLASS =
  'max-w-full truncate px-0.5 text-[12px] leading-4 font-medium';

export const BADGE_CLASS =
  'pointer-events-none absolute top-0.5 right-3 flex rounded-full ring-2 ring-background';

export const BAR_MOTION_CLASS =
  'absolute inset-x-0 bottom-0 z-10 translate-y-0 transition-[translate] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-filled:translate-y-full data-filled:duration-200 motion-reduce:transition-none';
