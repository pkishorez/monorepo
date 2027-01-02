import { useEffect, useState } from 'react';

const MINUTE = 60;

export const elapsed = (since: number, now: number) => {
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return seconds < MINUTE
    ? `${seconds}s`
    : `${Math.floor(seconds / MINUTE)}m ${seconds % MINUTE}s`;
};

interface Time {
  readonly since: number;
  readonly until: number | null;
}

export function Elapsed({ since, until }: Time) {
  const [now, setNow] = useState(() => Date.now());
  const isOver = until !== null;
  useEffect(() => {
    if (isOver) return;
    let timer: ReturnType<typeof setTimeout>;
    const untilNextSecond = () => {
      timer = setTimeout(
        () => {
          setNow(Date.now());
          untilNextSecond();
        },
        1000 - ((Date.now() - since) % 1000),
      );
    };
    untilNextSecond();
    return () => clearTimeout(timer);
  }, [isOver, since]);
  return elapsed(since, until ?? now);
}

const LONG_ENOUGH_TO_SAY = 1000;

export function AndElapsed({ since, until }: Time) {
  return until !== null && until - since < LONG_ENOUGH_TO_SAY ? null : (
    <>
      <span className="whitespace-pre"> · </span>
      <Elapsed since={since} until={until} />
    </>
  );
}
