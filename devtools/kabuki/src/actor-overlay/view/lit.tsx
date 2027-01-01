import { useLayoutEffect, useRef, useState } from 'react';
import { Locator } from '@kestack/kabuki/fake';
import type { Spot } from '@kestack/kabuki/fake/types';
import { edgesOf, sideFor } from '../shared/index.ts';
import type { Edges, Side } from '../shared/index.ts';

const LOOKS_EVERY = 200;

const ROOM = 6;

const foundAt = (of: ReadonlyArray<Spot>) =>
  of.flatMap((spot) => Locator.on(document, spot));

const drawAt = (hole: HTMLElement, { left, top, right, bottom }: Edges) => {
  hole.style.translate = `${left - ROOM}px ${top - ROOM}px`;
  hole.style.width = `${right - left + ROOM * 2}px`;
  hole.style.height = `${bottom - top + ROOM * 2}px`;
};

export const useLit = (
  of: ReadonlyArray<Spot> | null,
  strip: { readonly current: HTMLElement | null },
) => {
  const hole = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<Side>('top');
  useLayoutEffect(() => {
    if (of === null) return;
    setSide('top');
    let frame = 0;
    let lookedAt = -LOOKS_EVERY;
    let elements: ReadonlyArray<Element> = [];
    const follow = (now: number) => {
      frame = requestAnimationFrame(follow);
      const isGone = elements.some((one) => !one.isConnected);
      if (isGone || now - lookedAt >= LOOKS_EVERY) {
        lookedAt = now;
        elements = foundAt(of);
      }
      const edges = edgesOf(
        elements
          .filter((one) => one.isConnected)
          .map((one) => one.getBoundingClientRect()),
      );
      const at = hole.current;
      if (at === null) return;
      at.style.opacity = edges === null ? '0' : '1';
      if (edges === null) return;
      drawAt(at, edges);
      const height = strip.current?.offsetHeight ?? 0;
      setSide((side) => sideFor(edges, { side, height, screen: innerHeight }));
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [of, strip]);
  return { hole, side };
};
