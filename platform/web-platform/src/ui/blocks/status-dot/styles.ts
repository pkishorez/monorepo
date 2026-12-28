import type { Transition } from 'motion/react';

/** What a dot says: running, getting there, waiting for a person, failed, or stopped and unknown. */
export type StatusTone = 'ready' | 'busy' | 'waiting' | 'failed' | 'idle';

export const STATUS_TONES = [
  'ready',
  'busy',
  'waiting',
  'failed',
  'idle',
] as const satisfies ReadonlyArray<StatusTone>;

export const DOT_CLASS = 'inline-block shrink-0 rounded-full';

export const DOT_SIZE = {
  default: 'size-1.5',
  large: 'size-2',
} as const;

export const TONE_CLASS = {
  ready: 'bg-(--status-ready,var(--success))',
  busy: 'bg-(--status-busy,var(--muted-foreground))',
  waiting: 'bg-(--status-waiting,var(--warning))',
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
