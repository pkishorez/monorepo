import type { Transition } from 'motion/react';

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

export const STALE_OPACITY = 0.45;

export const BREATHE: {
  readonly opacity: Array<number>;
  readonly transition: Transition;
} = {
  opacity: [1, 0.35, 1],
  transition: { duration: 1.6, ease: 'easeInOut', repeat: Infinity },
};
