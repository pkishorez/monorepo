import { useSyncExternalStore } from 'react';

const WIDE = '(min-width: 60rem)';

const matches = (query: string): boolean =>
  globalThis.matchMedia?.(query).matches ?? false;

const watchWide = (changed: () => void) => {
  const query = globalThis.matchMedia?.(WIDE);
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
};

export const useWide = (): boolean =>
  useSyncExternalStore(
    watchWide,
    () => matches(WIDE),
    () => false,
  );

export const isStill = (): boolean =>
  globalThis.matchMedia === undefined ||
  matches('(prefers-reduced-motion: reduce)');

export const byTouch = matches('(hover: none)');
