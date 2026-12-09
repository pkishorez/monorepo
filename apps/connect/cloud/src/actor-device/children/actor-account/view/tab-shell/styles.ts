export const WIDE = '(min-width: 48rem)';

export const FRAME_CLASS =
  'flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground md:flex-row';

export const PANELS_CLASS =
  'relative order-first min-h-0 min-w-0 flex-1 md:order-none';

export const PANEL_CLASS = 'absolute inset-0 flex flex-col';

export const NAV_CLASS =
  'relative flex shrink-0 items-stretch border-t-(length:--hairline) border-border bg-background pt-1 pr-[calc(0.375rem+env(safe-area-inset-right))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pl-[calc(0.375rem+env(safe-area-inset-left))] md:w-22 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:pt-[calc(0.75rem+env(safe-area-inset-top))] md:pr-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:pl-0';

export const START_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:flex-none md:flex-col md:gap-1 md:overflow-visible [&::-webkit-scrollbar]:hidden';

export const END_CLASS = 'flex shrink-0 md:mt-auto md:flex-col md:gap-1';

export const FOOT_CLASS =
  'hidden md:flex md:justify-center md:pt-3 md:empty:hidden';

export const TAB_CLASS =
  'group/tab relative isolate flex w-20 flex-none flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-muted-foreground outline-none select-none touch-manipulation transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] before:absolute before:inset-0.5 before:-z-10 before:rounded-xl before:bg-transparent before:transition-colors before:duration-150 before:ease-out hover:text-foreground hover:before:bg-foreground/5 active:before:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground aria-[current=page]:before:bg-foreground/8 md:mx-1 md:w-auto md:px-0.5';

export const PILL_CLASS =
  'relative grid h-7 w-14 place-items-center [&_svg]:size-5 [&_svg]:shrink-0';

export const LABEL_CLASS =
  'max-w-full truncate px-0.5 text-[12px] leading-4 font-medium';

export const BADGE_CLASS =
  'pointer-events-none absolute top-0.5 right-3 flex rounded-full ring-2 ring-background';

export const BAR_CLASS =
  'flex shrink-0 items-center gap-3 bg-background pt-2 pr-[calc(1rem+env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))]';

export const CAPSULE_CLASS =
  'relative isolate mr-auto flex h-16 min-w-0 shrink items-center overflow-x-auto overscroll-x-contain rounded-full border-(length:--hairline) border-border bg-muted p-1.5 shadow-lg touch-none data-single:p-0 [scrollbar-width:none] data-overflows:touch-pan-x [&::-webkit-scrollbar]:hidden';

export const INDICATOR_CLASS =
  'pointer-events-none absolute top-1.5 bottom-1.5 left-0 -z-10 rounded-full bg-background shadow-sm in-data-single:top-0 in-data-single:bottom-0 in-data-single:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-dragging:transition-none motion-reduce:transition-none';

export const CAPSULE_TAB_CLASS =
  'relative grid h-full w-18 flex-none in-data-single:w-21 place-items-center rounded-full text-muted-foreground outline-none select-none transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground';

export const CIRCLE_CLASS =
  'grid size-16 flex-none place-items-center rounded-full border-(length:--hairline) border-border bg-muted shadow-lg';

export const CIRCLE_TAB_CLASS =
  'grid size-full place-items-center rounded-full text-muted-foreground outline-none select-none transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-sm';

export const ICON_CLASS =
  'relative grid place-items-center [&_svg]:size-6 [&_svg]:shrink-0 [&>[data-badge]]:-top-1 [&>[data-badge]]:-right-1.5';
