import { useEffect, useState } from 'react';

const READ = 1_200;

const LASTS = 300;

const NEVER = Symbol('never');

const useIsPast = (milliseconds: number, since: unknown) => {
  const [past, setPast] = useState<unknown>(NEVER);
  useEffect(() => {
    const waiting = setTimeout(() => setPast(since), milliseconds);
    return () => clearTimeout(waiting);
  }, [milliseconds, since]);
  return past === since;
};

export const useSteady = <A>(first: A, now: A) => {
  const [shown, setShown] = useState(first);
  const isRead = useIsPast(READ, shown);
  const isLasting = useIsPast(LASTS, now);
  if (isRead && isLasting && shown !== now) setShown(now);
  return shown;
};
