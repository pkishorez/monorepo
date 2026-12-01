import { useSyncExternalStore } from 'react';

/** The width from which a stack lays its screens side by side: Tailwind's lg. */
export const WIDE = '(min-width: 64rem)';

/** Whether the screen is WIDE now, for code that runs outside a render. */
export const wideNow = (): boolean =>
  typeof matchMedia === 'function' && matchMedia(WIDE).matches;

const subscribe = (onChange: () => void) => {
  if (typeof matchMedia !== 'function') return () => {};
  const list = matchMedia(WIDE);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

/** Whether the screen is at least WIDE; false before the page runs. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, wideNow, () => false);
}
