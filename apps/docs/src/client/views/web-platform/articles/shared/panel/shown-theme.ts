import { useSyncExternalStore } from 'react';
import type { Theme } from '@kestack/web-platform/ui/foundations';

let shown: Theme = 'light';
const listeners = new Set<() => void>();

export const showTheme = (theme: Theme): void => {
  shown = theme;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useShownTheme = (): Theme =>
  useSyncExternalStore(
    subscribe,
    () => shown,
    () => 'light',
  );
