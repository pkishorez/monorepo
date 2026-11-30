/*
 * The banner's classes. Its colors are the app's: a stale banner reads
 * `--stale-surface` and `--stale-foreground`, a failed one
 * `--failed-surface`, `--failed-foreground` and `--failed-border`, each
 * falling back to a neutral.
 */

/** `stale`: a last copy shown while what's current can't be had. `failed`: a refresh that failed while it could. */
export type StaleBannerVariant = 'stale' | 'failed';

export const BANNER_CLASS =
  'flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-caption text-pretty [&_b]:font-semibold [&_strong]:font-semibold';

export const VARIANT_CLASS = {
  stale:
    'bg-(--stale-surface,var(--muted)) text-(--stale-foreground,var(--muted-foreground))',
  failed:
    'bg-(--failed-surface,var(--muted)) text-(--failed-foreground,var(--foreground)) shadow-[inset_0_0_0_1px_var(--failed-border,var(--border))]',
} as const satisfies Record<StaleBannerVariant, string>;

export const ICON_CLASS = 'mt-px size-4 shrink-0';

export const TEXT_CLASS = 'min-w-0 flex-1';

/** Its one action, such as Retry: text in full-strength ink, with a 44px target over the banner's padding. */
export const ACTION_CLASS =
  "relative -my-0.5 shrink-0 self-center rounded-sm px-0.5 font-medium whitespace-nowrap text-foreground touch-manipulation select-none after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";
