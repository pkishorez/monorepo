import { useEffect } from 'react';
import type { RefObject } from 'react';
import { isPressed, shortcutKeys } from '../shared/index.ts';

export const useKeysLocked = (
  isLocked: boolean,
  ours: RefObject<HTMLElement | null>,
  shortcut: string,
) =>
  useEffect(() => {
    if (!isLocked) return;
    const keys = shortcutKeys(shortcut);
    const pressed = (event: KeyboardEvent) => {
      const isOurs =
        event.target instanceof Node && ours.current?.contains(event.target);
      if (!event.isTrusted || isOurs || (keys && isPressed(keys, event)))
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    addEventListener('keydown', pressed, { capture: true });
    return () => removeEventListener('keydown', pressed, { capture: true });
  }, [isLocked, ours, shortcut]);
