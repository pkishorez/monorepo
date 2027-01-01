import { useSyncExternalStore } from 'react';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';

const watch = (changed: () => void) => {
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, {
    attributeFilter: [THEME_ATTRIBUTE, 'class', 'style'],
  });
  return () => watcher.disconnect();
};

const opposite = () =>
  getComputedStyle(document.documentElement).colorScheme === 'dark'
    ? 'light'
    : 'dark';

export const useOppositeTheme = () => useSyncExternalStore(watch, opposite);
