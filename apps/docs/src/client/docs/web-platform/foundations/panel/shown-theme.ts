import { useSyncExternalStore } from 'react';
import type { Theme } from '@kestack/web-platform/ui-v2/foundations';

/*
 * The theme every foundations page shows, one for the whole site, so the
 * switch on any page changes every panel on Tokens, Type and Motion at
 * once. Light until it is switched, on the server too.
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
