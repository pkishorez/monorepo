import { Progress as Root, ProgressTrack } from '@ui-sdk/react/progress';
import { motion, useReducedMotion } from 'motion/react';
import { cn, SPRING } from '../../foundations/index.ts';
import { FILL_CLASS, TRACK_CLASS } from './styles.ts';

const shownOf = (value: number | null, max: number) =>
  value === null ? 1 : Math.min(Math.max(value / max, 0), 1);

const FILLING = { ...SPRING, visualDuration: 0.3 } as const;

export type ProgressProps = {
  /** How far the work has come, from 0 to `max`; `null` while how far is unknown. */
  readonly value: number | null;
  /** The value at which the work is done, 100 by default. */
  readonly max?: number;
  /** What the work is, read out with the value: "Downloading version 2". */
  readonly label: string;
  /** Its width, such as `flex-1` in a row, added last so it wins. */
  readonly className?: string;
};

/**
 * A thin bar that fills as work goes on, read out as a progress bar.
 *
 * It takes the same room at every value, so nothing moves as it fills. The
 * fill slides to each new value on a spring with no bounce, by `transform`
 * alone; a value that comes mid-slide turns it without a stop, so quick
 * steps read as one smooth fill. Under reduced motion it steps. With
 * `value` null it holds still at full width and pulses gently.
 */
export function Progress({
  value,
  max = 100,
  label,
  className,
}: ProgressProps) {
  const still = useReducedMotion() === true;
  return (
    <Root
      value={value}
      max={max}
      aria-label={label}
      className={cn('w-full', className)}
    >
      <ProgressTrack className={TRACK_CLASS}>
        <motion.div
          aria-hidden
          data-indeterminate={value === null ? '' : undefined}
          className={FILL_CLASS}
          initial={false}
          animate={{ x: `${(shownOf(value, max) - 1) * 100}%` }}
          transition={still ? { duration: 0 } : FILLING}
        />
      </ProgressTrack>
    </Root>
  );
}
