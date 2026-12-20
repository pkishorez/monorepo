import { Progress as Root, ProgressTrack } from '@ui-sdk/react/progress';
import { cn } from '../../foundations/index.ts';
import { FILL_CLASS, TRACK_CLASS } from './styles.ts';

const shownOf = (value: number | null, max: number) =>
  value === null ? 1 : Math.min(Math.max(value / max, 0), 1);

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
 * fill slides to each new value in 300ms, ease-out, by `transform` alone;
 * under reduced motion it steps. With `value` null it holds still at full
 * width and pulses gently.
 */
export function Progress({
  value,
  max = 100,
  label,
  className,
}: ProgressProps) {
  return (
    <Root
      value={value}
      max={max}
      aria-label={label}
      className={cn('w-full', className)}
    >
      <ProgressTrack className={TRACK_CLASS}>
        <div
          aria-hidden
          data-indeterminate={value === null ? '' : undefined}
          className={FILL_CLASS}
          style={{
            transform: `translateX(${(shownOf(value, max) - 1) * 100}%)`,
          }}
        />
      </ProgressTrack>
    </Root>
  );
}
