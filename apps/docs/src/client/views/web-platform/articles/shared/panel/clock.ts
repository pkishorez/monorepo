import { useSyncExternalStore } from 'react';

let read: number | null = null;

const subscribe = () => () => {};

export const useClock = (): number | null =>
  useSyncExternalStore(
    subscribe,
    () => (read ??= Date.now()),
    () => null,
  );
