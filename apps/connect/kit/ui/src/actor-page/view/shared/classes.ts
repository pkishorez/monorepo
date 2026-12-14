const SIDES =
  '[--surface-gutter:1rem] [--surface-pad:0.5rem] [--surface-top:0.5rem] @3xl/page:[--surface-gutter:2rem] mx-auto w-full pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';

export const GUTTER = `${SIDES} max-w-3xl`;

export const WIDE = SIDES;

export const HAIRLINE =
  "after:pointer-events-none after:absolute after:inset-x-0 after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-['']";
