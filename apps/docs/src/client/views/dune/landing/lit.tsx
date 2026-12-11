import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { lighting } from '@kestack/dune';
import { HtmlCanvas } from '@kestack/dune/react';
import { PAGE_HEX } from './shared/theme/index.ts';

export function Lit({
  children,
  className,
  minHeight,
}: {
  readonly children: ReactNode;
  readonly className?: string;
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
