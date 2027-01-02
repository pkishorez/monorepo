import { useEffect, useState } from 'react';

const MINUTE = 60;

export const elapsed = (since: number, now: number) => {
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return seconds < MINUTE
    ? `${seconds}s`
    : `${Math.floor(seconds / MINUTE)}m ${seconds % MINUTE}s`;
};

export function Elapsed({
  since,
  until,
}: {
  readonly since: number;
  readonly until: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  const isOver = until !== null;
  useEffect(() => {
    if (isOver) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isOver]);
  return elapsed(since, until ?? now);
}
