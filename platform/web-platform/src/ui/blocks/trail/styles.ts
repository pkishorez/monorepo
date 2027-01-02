export const TRAIL_CLASS = 'relative isolate flex min-h-0 min-w-0 flex-1';

export const OUTERMOST_CLASS = 'overflow-clip';

export const SCREENS_CLASS =
  'pointer-events-none relative flex min-h-0 min-w-0 flex-1';

export const SCREEN_CLASS =
  "pointer-events-auto relative isolate flex min-h-0 shrink-0 origin-left flex-col overflow-hidden bg-background after:pointer-events-none after:absolute after:inset-0 after:z-sticky after:rounded-[inherit] after:border-border after:content-[''] data-earlier:rounded-card data-earlier:after:border-(length:--hairline) data-front:shadow-[0_0_40px_-8px_rgb(0_0_0/0.22)] data-newest:shadow-[0_0_40px_-8px_rgb(0_0_0/0.22)] data-newest:after:border-x-(length:--hairline) data-edged:after:border-r-(length:--hairline)";

export const LATER_CLASS =
  'pointer-events-none absolute inset-y-0 left-0 flex min-h-0 outline-none will-change-transform';

export const CONTENT_CLASS = 'flex min-h-0 flex-1 flex-col';

export const FADE_CLASS =
  'pointer-events-none absolute inset-0 z-sticky bg-background';

export const STRIP_CLASS =
  'absolute inset-0 z-sticky flex bg-background opacity-0 transition-opacity duration-150 ease-out not-data-shown:pointer-events-none data-shown:opacity-100';

export const STRIP_NAME_CLASS =
  'flex items-center overflow-hidden pt-7 pb-4 text-caption font-medium text-muted-foreground [writing-mode:vertical-rl]';
