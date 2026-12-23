import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

export const useDocked = (
  bar: RefObject<HTMLElement | null>,
  isAway: boolean,
) => {
  const [isSettled, setSettled] = useState(true);
  useLayoutEffect(() => {
    if (isAway) {
      setSettled(false);
      return;
    }
    let isCurrent = true;
    const moving = bar.current?.getAnimations() ?? [];
    void Promise.allSettled(moving.map(({ finished }) => finished)).then(() => {
      if (isCurrent) setSettled(true);
    });
    return () => {
      isCurrent = false;
    };
  }, [bar, isAway]);
  return !isAway && isSettled;
};
