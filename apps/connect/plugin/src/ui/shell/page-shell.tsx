import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { About } from './about/about.js';

const GUTTER =
  'mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';

const HAIRLINE =
  "after:pointer-events-none after:absolute after:inset-x-0 after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-['']";

export interface PageShellProps {
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  readonly end?: ReactNode;
  readonly dock?: ReactNode;
  readonly children?: ReactNode;
}

export function PageShell({
  title,
  subtitle,
  end,
  dock,
  children,
}: PageShellProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState(false);
  const [over, setOver] = useState(false);
  const docked = dock !== undefined && dock !== null;
  const measure = useCallback(() => {
    const at = scroller.current;
    if (at === null) return;
    setUnder(at.scrollTop > 2);
    setOver(at.scrollHeight - at.scrollTop - at.clientHeight > 2);
  }, []);
  useEffect(() => {
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    if (scroller.current !== null) watch.observe(scroller.current);
    if (content.current !== null) watch.observe(content.current);
    return () => watch.disconnect();
  }, [measure]);
  return (
    <section
      data-place="page"
      className="@container/page flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      <header
        data-under={under || undefined}
        className={`relative z-sticky shrink-0 bg-background pt-[calc(1rem+var(--safe-top,env(safe-area-inset-top)))] ${HAIRLINE} after:bottom-0 after:border-b-(length:--hairline) data-under:after:opacity-100`}
      >
        <div className={`${GUTTER} flex min-h-14 items-center gap-3 pb-3`}>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="truncate text-screen">{title}</h1>
            {subtitle !== undefined && subtitle !== null && (
              <p className="truncate text-caption text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 empty:hidden">
            {end}
            <About />
          </div>
        </div>
      </header>
      <div
        ref={scroller}
        onScroll={measure}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          ref={content}
          className={`${GUTTER} flex min-h-full flex-col pt-3 ${docked ? 'pb-6' : 'pb-[calc(2rem+var(--safe-bottom,env(safe-area-inset-bottom)))]'}`}
        >
          {children}
        </div>
      </div>
      {docked && (
        <footer
          data-over={over || undefined}
          className={`relative shrink-0 bg-background pt-2 pb-[calc(0.75rem+var(--safe-bottom,env(safe-area-inset-bottom)))] ${HAIRLINE} after:top-0 after:border-t-(length:--hairline) data-over:after:opacity-100`}
        >
          <div className={`${GUTTER} flex flex-col gap-2`}>{dock}</div>
        </footer>
      )}
    </section>
  );
}
