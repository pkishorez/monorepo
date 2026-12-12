import { useEffect, useState } from 'react';
import { cn } from '../../foundations/index.ts';
import { freshness } from './freshness.ts';

const SAY_AGAIN_EVERY_MS = 30_000;

export type FreshnessProps = {
  /** When, in ms since the epoch. */
  readonly at: number;
  readonly className?: string;
};

export function Freshness({ at, className }: FreshnessProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), SAY_AGAIN_EVERY_MS);
    return () => clearInterval(timer);
  }, [at]);
  return (
    <time
      dateTime={new Date(at).toISOString()}
      title={new Date(at).toLocaleString()}
      className={cn('tabular-nums', className)}
    >
      {freshness(at, now)}
    </time>
  );
}
