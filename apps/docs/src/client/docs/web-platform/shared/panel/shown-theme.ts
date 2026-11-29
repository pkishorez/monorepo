import { useSyncExternalStore } from 'react';
import type { Theme } from '@kestack/web-platform/ui/foundations';

/*
 * The theme every web-platform page drawn in the new UI shows, one for
 * the whole site, so the switch on any page changes every panel on every
 * page at once. Light until it is switched, on the server too.
 */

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
