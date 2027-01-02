export const ROOT_CLASS = 'relative flex min-h-0 min-w-0 flex-1 flex-col';

export const SCROLLER_CLASS =
  'min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none] @container/transcript';

export const COLUMN_CLASS =
  'mx-auto flow-root w-full max-w-3xl pr-[max(1rem,var(--safe-right))] pb-6 pl-[max(1rem,var(--safe-left))] @3xl/transcript:px-8';

export const LIST_CLASS = 'flow-root';

export const OLDER_CLASS = 'flex h-12 items-center justify-center';

export const ITEM_CLASS =
  'flow-root min-w-0 pt-8 @xl/transcript:pt-10 [[data-key]:has(>[data-from=reply])+&]:has-[>[data-from=reply]]:pt-4';

export const FIRST_CLASS = 'flow-root min-w-0 pt-4';

export const JUMP_CLASS =
  'absolute bottom-4 left-1/2 z-sticky -translate-x-1/2 transition-[opacity,scale,visibility] duration-200 ease-out motion-reduce:transition-[opacity,visibility]';

export const JUMP_AWAY_CLASS =
  'pointer-events-none invisible scale-90 opacity-0 motion-reduce:scale-100';

export const JUMP_BUTTON_CLASS =
  'size-11 rounded-full bg-popover text-foreground shadow-popup ring-(length:--hairline) ring-border pointer-fine:size-11 [&_svg]:size-5';

export const JUMP_NEW_CLASS =
  'absolute top-0 right-0 size-3 rounded-full bg-foreground ring-2 ring-background';
