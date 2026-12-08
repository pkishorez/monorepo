import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { lighting } from '@kestack/dune';
import { HtmlCanvas } from '@kestack/dune/react';
import { PAGE_HEX } from '../theme/index.ts';

/*
 * A part of the landing page drawn through dune: its children in an
 * <HtmlCanvas> under the lighting, on the page's own colour, so where
 * nothing is drawn the canvas is the page. A canvas can't grow with what
 * is in it, so the box around it takes the height its children lay out
 * at, measured as they change, or `minHeight` if that is taller. Each
 * part spans the page's width, so the lit floor has no edge to show, and
 * every part shares the page's one light, which moves on from one to the
 * next.
 */

export function Lit({
  children,
  className,
  minHeight,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  /** At least this tall, in px: for a part with something laid over it. */
  readonly minHeight?: number;
}) {
  const [inner, setInner] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number>();
  const effect = useMemo(
    () =>
      lighting({ ambient: 0.82, intensity: 0.85, raise: 18, floor: PAGE_HEX }),
    [],
  );

  useLayoutEffect(() => {
    if (!inner) return;
    const measure = () => setHeight(inner.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(inner);
    return () => watch.disconnect();
  }, [inner]);

  return (
    <div style={height === undefined ? undefined : { height }}>
      <HtmlCanvas effect={effect}>
        <div ref={setInner} className={className} style={{ minHeight }}>
          {children}
        </div>
      </HtmlCanvas>
    </div>
  );
}
