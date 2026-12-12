import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../foundations/index.ts';
import {
  BREATHE,
  DOT_CLASS,
  DOT_SIZE,
  STALE_OPACITY,
  TONE_CLASS,
} from './styles.ts';
import type { StatusTone } from './styles.ts';

export type StatusDotProps = {
  readonly tone: StatusTone;
  /** The last known state, while the current one can't be known: faded, and still. */
  readonly stale?: boolean;
  /** `large` for a status card or a bar: 10px rather than 8px. */
  readonly size?: keyof typeof DOT_SIZE;
  readonly className?: string;
};

export function StatusDot({
  tone,
  stale = false,
  size = 'default',
  className,
}: StatusDotProps) {
  const still = useReducedMotion() === true;
  const breathes = tone === 'busy' && !stale && !still;
  return (
    <motion.span
      aria-hidden
      data-tone={tone}
      data-stale={stale || undefined}
      {...(breathes
        ? {
            animate: { opacity: BREATHE.opacity },
            transition: BREATHE.transition,
          }
        : {
            animate: { opacity: stale ? STALE_OPACITY : 1 },
            transition: { duration: 0 },
          })}
      className={cn(DOT_CLASS, DOT_SIZE[size], TONE_CLASS[tone], className)}
    />
  );
}
