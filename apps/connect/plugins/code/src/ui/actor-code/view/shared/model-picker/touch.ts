import { useSyncExternalStore } from 'react';

const TOUCH = '(pointer: coarse)';

const watch = (changed: () => void) => {
  const list = matchMedia(TOUCH);
  list.addEventListener('change', changed);
  return () => list.removeEventListener('change', changed);
};

const now = () => matchMedia(TOUCH).matches;

const onServer = () => false;

export const useTouch = () => useSyncExternalStore(watch, now, onServer);
