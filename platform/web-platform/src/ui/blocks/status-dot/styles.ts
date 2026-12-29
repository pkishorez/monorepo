/** What a dot says: running, getting there, waiting for a person, failed, or stopped and unknown. */
export type StatusTone = 'ready' | 'busy' | 'waiting' | 'failed' | 'idle';

export const STATUS_TONES = [
  'ready',
  'busy',
  'waiting',
  'failed',
  'idle',
] as const satisfies ReadonlyArray<StatusTone>;

export const DOT_CLASS = 'relative inline-block shrink-0 rounded-full';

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

export const STALE_CLASS = 'opacity-45';

export const BUSY_CLASS = 'text-(--status-busy,var(--muted-foreground))';

export const PAIR_CLASS = 'absolute -inset-[45.5%] size-auto';
