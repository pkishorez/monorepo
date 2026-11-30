import { useEffect, useState } from 'react';
import { cn } from '../../foundations/index.ts';
import { freshness } from './freshness.ts';

/*
 * `freshness` on screen, said again every 30 seconds, in tabular figures
 * so it never jumps as it counts. A `<time>`, so the moment itself is
 * there for whatever reads the page.
 */

/** How often it is said again. */
const EVERY = 30_000;

export type FreshnessProps = {
  /** When, in ms since the epoch. */
  readonly at: number;
  readonly className?: string;
};

export function Freshness({ at, className }: FreshnessProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), EVERY);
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
