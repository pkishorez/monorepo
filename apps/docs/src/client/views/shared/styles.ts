export const column = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

export const link =
  'text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground';

export const label = 'text-xs font-medium text-muted-foreground';

export const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const pill = `group inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-medium transition-[border-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none ${focus}`;

export const button = {
  solid: `${pill} bg-foreground text-background`,
  outline: `${pill} border border-border bg-background hover:border-foreground/30`,
} as const;
