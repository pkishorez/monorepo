import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { isMotionReduced } from '@kestack/web-platform/ui/foundations';

const NEAR_PX = 28;

const MOVES = ['wheel', 'touchend', 'scrollend'] as const;

const isField = (element: HTMLElement) =>
  element instanceof HTMLTextAreaElement;

const isWritingAtEnd = (element: HTMLElement) =>
  isField(element) && document.activeElement === element
    ? element.selectionEnd === element.value.length
    : undefined;

export const usePinned = (
  scroller: RefObject<HTMLElement | null>,
  text: string,
  isBig: boolean,
) => {
  const isPinned = useRef(true);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    const read = () => {
      const { scrollHeight, clientHeight, scrollTop } = element;
      isPinned.current = scrollHeight - clientHeight - scrollTop < NEAR_PX;
    };
    const atOnce = new ResizeObserver(() => {
      if (isWritingAtEnd(element) ?? isPinned.current)
        element.scrollTop = element.scrollHeight;
    });
    atOnce.observe(element);
    for (const moved of MOVES)
      element.addEventListener(moved, read, { passive: true });
    return () => {
      atOnce.disconnect();
      for (const moved of MOVES) element.removeEventListener(moved, read);
    };
  }, [scroller]);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    if (!isBig) isPinned.current = true;
    if (!(isWritingAtEnd(element) ?? isPinned.current)) return;
    element.scrollTo({
      top: element.scrollHeight,
      behavior: isField(element) || isMotionReduced() ? 'instant' : 'smooth',
    });
  }, [scroller, text, isBig]);
};
