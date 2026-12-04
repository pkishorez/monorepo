import type { Transition } from 'motion/react';

/*
 * The dot's classes. Its colors are the app's: each tone reads a CSS
 * variable the app sets, `--status-ready`, `--status-busy`,
 * `--status-failed` and `--status-idle`, and falls back to a neutral, so
 * a dot is never a color the app didn't choose.
 */

/** What a dot says: running, getting there, failed, or stopped and unknown. */
export type StatusTone = 'ready' | 'busy' | 'failed' | 'idle';

export const STATUS_TONES = [
  'ready',
  'busy',
  'failed',
  'idle',
] as const satisfies ReadonlyArray<StatusTone>;

export const DOT_CLASS = 'inline-block shrink-0 rounded-full';

export const DOT_SIZE = {
  default: 'size-2',
  large: 'size-2.5',
} as const;

export const TONE_CLASS = {
  ready: 'bg-(--status-ready,var(--foreground))',
  busy: 'bg-(--status-busy,var(--muted-foreground))',
  failed: 'bg-(--status-failed,var(--destructive))',
  idle: 'shadow-[inset_0_0_0_1.5px_var(--status-idle,var(--muted-foreground))]',
} as const satisfies Record<StatusTone, string>;

/** A last known state, shown while nobody can know the current one. */
export const STALE_OPACITY = 0.45;

/** A busy dot's breath: down to 0.35 and back, 1.6s, for as long as it is busy. */
export const BREATHE: {
  readonly opacity: Array<number>;
  readonly transition: Transition;
} = {
  opacity: [1, 0.35, 1],
  transition: { duration: 1.6, ease: 'easeInOut', repeat: Infinity },
};
