import { useCallback, useEffect, useRef } from 'react';
import type { SessionAt } from '../../../logic/shared/index.ts';

const MARGIN = '200px 0px';

export function useSeen(onSeen: (rows: ReadonlyArray<SessionAt>) => void) {
  const latest = useRef(onSeen);
  latest.current = onSeen;
  const sent = useRef(new Set<string>());
  const observer = useRef<IntersectionObserver | null>(null);
  const waiting = useRef<SessionAt[]>([]);
  const pending = useRef(new Set<Element>());

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    let frame = 0;
    const flush = () => {
      frame = 0;
      const rows = waiting.current;
      waiting.current = [];
      if (rows.length > 0) latest.current(rows);
    };
    const made = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target as HTMLElement;
          const { key, session } = element.dataset;
          made.unobserve(element);
          if (key === undefined || session === undefined) continue;
          const id = `${key}/${session}`;
          if (sent.current.has(id)) continue;
          sent.current.add(id);
          waiting.current.push({ key, session });
        }
        if (frame === 0) frame = requestAnimationFrame(flush);
      },
      { rootMargin: MARGIN },
    );
    observer.current = made;
    for (const element of pending.current) made.observe(element);
    pending.current.clear();
    return () => {
      cancelAnimationFrame(frame);
      made.disconnect();
      observer.current = null;
    };
  }, []);

  return useCallback((element: HTMLElement | null) => {
    if (element === null) return;
    if (observer.current === null) pending.current.add(element);
    else observer.current.observe(element);
  }, []);
}
