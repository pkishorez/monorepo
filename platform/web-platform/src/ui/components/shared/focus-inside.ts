import { useEffect } from 'react';
import type { RefObject } from 'react';

const isLost = (now: Element | null) =>
  now === null || now === document.body || now.closest('[inert]') !== null;

export function useFocusInside(
  screen: RefObject<HTMLElement | null>,
  isOpen: boolean,
) {
  useEffect(() => {
    const before = document.activeElement;
    if (
      !isOpen ||
      !(before instanceof HTMLElement) ||
      !before.matches(':focus-visible') ||
      screen.current?.contains(before)
    )
      return;
    screen.current?.focus({ preventScroll: true });
    return () => {
      if (isLost(document.activeElement) && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, [screen, isOpen]);
}
