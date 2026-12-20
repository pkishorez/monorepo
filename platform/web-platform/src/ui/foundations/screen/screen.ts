import { useCallback, useSyncExternalStore } from 'react';

const LARGE = '(min-width: 48rem)';

export const matches = (query: string) =>
  typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;

export const still = () => matches('(prefers-reduced-motion: reduce)');

const watchLarge = (changed: () => void) => {
  const list = window.matchMedia?.(LARGE);
  list?.addEventListener('change', changed);
  return () => list?.removeEventListener('change', changed);
};

export const useLarge = () =>
  useSyncExternalStore(
    watchLarge,
    useCallback(() => matches(LARGE), []),
    () => false,
  );

export const SELECTABLE = {
  userSelect: 'auto',
  WebkitUserSelect: 'auto',
} as const;
