/**
 * Why a last copy is shown.
 *
 * `stale`: what's current can't be had. `failed`: a refresh that failed
 * while it could.
 */
export type StaleBannerVariant = 'stale' | 'failed';

export const BANNER_CLASS =
  'flex items-start gap-3 rounded-card py-3 pr-3 pl-3.5 text-label font-normal text-pretty [&_b]:font-semibold [&_strong]:font-semibold';

export const VARIANT_CLASS = {
  stale:
    'bg-(--stale-surface,var(--muted)) text-(--stale-foreground,var(--muted-foreground)) shadow-[inset_0_0_0_var(--hairline,1px)_color-mix(in_oklab,currentColor_14%,transparent)]',
  failed:
    'bg-(--failed-surface,var(--muted)) text-foreground shadow-[inset_0_0_0_var(--hairline,1px)_var(--failed-border,var(--border))]',
} as const satisfies Record<StaleBannerVariant, string>;

export const ICON_CLASS = 'mt-0.5 size-4 shrink-0';

export const ICON_VARIANT_CLASS = {
  stale: '',
  failed: 'text-(--failed-foreground,var(--destructive))',
} as const satisfies Record<StaleBannerVariant, string>;

export const TEXT_CLASS = 'min-w-0 flex-1 py-px';

export const ACTION_CLASS =
  "relative -my-1 shrink-0 self-center rounded-full bg-background/80 px-3 py-1.5 text-caption font-medium whitespace-nowrap text-foreground shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_10%,transparent),0_1px_2px_oklch(0_0_0/0.06)] transition-colors touch-manipulation select-none after:absolute after:-inset-x-1 after:-inset-y-[7px] after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 pointer-fine:hover:bg-background";
