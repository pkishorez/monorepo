import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';

const NEAR_PX = 8;

const SHORTEST_THUMB = 0.24;

export const useEdges = (box: RefObject<HTMLElement | null>, text: string) => {
  useLayoutEffect(() => {
    const frame = box.current;
    const scroller = frame?.querySelector<HTMLElement>('[data-scroller]');
    if (!frame || !scroller) return;
    const look = () => {
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      const rest = scrollHeight - clientHeight;
      const shown = Math.max(SHORTEST_THUMB, clientHeight / scrollHeight);
      frame.toggleAttribute('data-over', scrollTop > 2);
      frame.toggleAttribute('data-under', rest - scrollTop > NEAR_PX);
      frame.toggleAttribute('data-overflows', rest > 2);
      frame.style.setProperty('--thumb', `${shown * 100}%`);
      frame.style.setProperty(
        '--thumb-at',
        `${rest > 0 ? (scrollTop / rest) * (1 - shown) * 100 : 0}%`,
      );
    };
    const resized = new ResizeObserver(look);
    resized.observe(scroller);
    scroller.addEventListener('scroll', look, { passive: true });
    look();
    return () => {
      resized.disconnect();
      scroller.removeEventListener('scroll', look);
    };
  }, [box, text]);
};
