import { useCallback, useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue } from 'motion/react';
import { isMotionReduced, SPRING } from '@kestack/web-platform/ui/foundations';

const PANELS = '[data-slot=tabs-panels]';

const JUMPED = 0.5;

const pagesIn = (panels: Element) =>
  [...panels.children].map((page) => page.getBoundingClientRect().height);

export const usePagesHeight = () => {
  const frame = useRef<HTMLDivElement>(null);
  const height = useMotionValue<number | 'auto'>('auto');
  const before = useRef<number | null>(null);
  const fit = useCallback(
    (isScrolled: boolean) => {
      const panels = frame.current?.querySelector(PANELS) ?? null;
      if (panels === null || panels.clientWidth === 0) return;
      const at = Math.abs(panels.scrollLeft) / panels.clientWidth;
      const pages = pagesIn(panels);
      const from = pages[Math.floor(at)] ?? 0;
      const to = pages[Math.ceil(at)] ?? from;
      const next = from + (to - from) * (at % 1);
      const was = before.current;
      before.current = at;
      if (height.get() === next) return;
      const follows = isScrolled && was !== null && Math.abs(at - was) < JUMPED;
      if (was === null || follows || isMotionReduced()) height.jump(next);
      else animate(height, next, SPRING);
    },
    [height],
  );
  useLayoutEffect(() => {
    const panels = frame.current?.querySelector(PANELS) ?? null;
    if (panels === null) return;
    fit(false);
    const sized = new ResizeObserver(() => fit(false));
    for (const page of panels.children) sized.observe(page);
    return () => sized.disconnect();
  }, [fit]);
  return { frame, height, onScroll: () => fit(true) };
};
