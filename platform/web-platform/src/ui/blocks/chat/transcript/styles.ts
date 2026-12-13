export const ROOT_CLASS = 'relative flex min-h-0 min-w-0 flex-1 flex-col';

export const SCROLLER_CLASS =
  'min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none] @container/transcript';

export const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pb-8 pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/transcript:px-8';

export const OLDER_CLASS = 'flex h-12 items-center justify-center';

export const ITEM_CLASS =
  'flow-root min-w-0 pt-10 has-[>[data-from=user]]:pt-14 @xl/transcript:pt-14 @xl/transcript:has-[>[data-from=user]]:pt-20';

export const FIRST_CLASS = 'flow-root min-w-0 pt-4';

export const JUMP_CLASS =
  'absolute bottom-3 left-1/2 z-sticky -translate-x-1/2 rounded-control border border-border bg-background shadow-lg';
