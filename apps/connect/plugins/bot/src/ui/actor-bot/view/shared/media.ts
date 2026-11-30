import { useCallback, useSyncExternalStore } from 'react';

export const WIDE = '(min-width: 48rem)';

export const COARSE = '(pointer: coarse)';

export const useMedia = (query: string, server = false): boolean =>
  useSyncExternalStore(
    useCallback(
      (changed: () => void) => {
        const list = matchMedia(query);
        list.addEventListener('change', changed);
        return () => list.removeEventListener('change', changed);
      },
      [query],
    ),
    () => matchMedia(query).matches,
    () => server,
  );
