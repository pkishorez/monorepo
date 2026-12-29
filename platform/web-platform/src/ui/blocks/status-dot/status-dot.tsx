import { Spinner } from '../../components/spinner/index.ts';
import { cn } from '../../foundations/index.ts';
import {
  BUSY_CLASS,
  DOT_CLASS,
  DOT_SIZE,
  PAIR_CLASS,
  STALE_CLASS,
  TONE_CLASS,
} from './styles.ts';
import type { StatusTone } from './styles.ts';

export type StatusDotProps = {
  readonly tone: StatusTone;
  /** The last known state, while the current one can't be known: faded, and still. */
  readonly stale?: boolean;
  /** `large` for a status card or a bar: 8px rather than 6px. */
  readonly size?: keyof typeof DOT_SIZE;
  readonly className?: string;
};

export function StatusDot({
  tone,
  stale = false,
  size = 'default',
  className,
}: StatusDotProps) {
  const isBusy = tone === 'busy' && !stale;
  return (
    <span
      aria-hidden
      data-tone={tone}
      data-stale={stale || undefined}
      className={cn(
        DOT_CLASS,
        DOT_SIZE[size],
        isBusy ? BUSY_CLASS : TONE_CLASS[tone],
        stale && STALE_CLASS,
        className,
      )}
    >
      {isBusy && <Spinner aria-hidden className={PAIR_CLASS} />}
    </span>
  );
}
