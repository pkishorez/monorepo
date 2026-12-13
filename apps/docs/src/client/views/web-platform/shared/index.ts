import { useSyncExternalStore } from 'react';
import { THEMES, type Theme } from '@kestack/web-platform/ui/foundations';

const key = 'web-platform.playground.theme';
const listeners = new Set<() => void>();
let temporary: Theme | undefined;

function read(): Theme {
  if (temporary) return temporary;
  try {
    const stored = localStorage.getItem(key);
    return THEMES.find((theme) => theme === stored) ?? 'light';
  } catch {
    return 'light';
  }
}

export function showTheme(theme: Theme) {
  try {
    localStorage.setItem(key, theme);
    temporary = undefined;
  } catch {
    temporary = theme;
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener('storage', refresh);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', refresh);
  };
}

function refresh(event: StorageEvent) {
  if (event.key === key || event.key === null)
    for (const listener of listeners) listener();
}

export const useShownTheme = (): Theme =>
  useSyncExternalStore(subscribe, read, () => 'light');
