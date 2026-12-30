export const LOOP_S = 5.2;

export const OUT = [0.23, 1, 0.32, 1] as const;

export const LANDS = {
  type: 'spring',
  visualDuration: 0.42,
  bounce: 0.28,
} as const;

export const forever = (duration: number, times?: Array<number>) => ({
  duration,
  ...(times === undefined ? {} : { times }),
  repeat: Infinity,
  ease: 'easeInOut' as const,
});
