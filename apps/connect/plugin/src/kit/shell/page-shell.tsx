import { useState } from 'react';
import type { ReactNode } from 'react';

const GUTTER =
  'mx-auto w-full max-w-3xl pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/page:px-8';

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
  const [under, setUnder] = useState(false);
  const docked = dock !== undefined && dock !== null;
  return (
    <section
      data-place="page"
      className="@container/page flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      <header
        data-under={under || undefined}
        className="relative z-sticky shrink-0 bg-background pt-[calc(0.75rem+var(--safe-top,env(safe-area-inset-top)))] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-(length:--hairline) after:border-border after:opacity-0 after:transition-opacity after:duration-150 after:ease-out after:content-[''] data-under:after:opacity-100"
      >
        <div className={`${GUTTER} flex min-h-14 items-center gap-3 pb-3`}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 className="truncate text-lede leading-7 font-semibold">
              {title}
            </h1>
            {subtitle !== undefined && subtitle !== null && (
              <p className="truncate text-caption text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
          {end !== undefined && end !== null && (
            <div className="flex shrink-0 items-center gap-1">{end}</div>
          )}
        </div>
      </header>
      <div
        onScroll={(event) => setUnder(event.currentTarget.scrollTop > 2)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          className={`${GUTTER} pt-1 ${docked ? 'pb-8' : 'pb-[calc(2rem+var(--safe-bottom,env(safe-area-inset-bottom)))]'}`}
        >
          {children}
        </div>
      </div>
      {docked && (
        <footer className="relative shrink-0 border-t-(length:--hairline) border-border bg-background pt-2.5 pb-[calc(0.625rem+var(--safe-bottom,env(safe-area-inset-bottom)))]">
          <div className={`${GUTTER} flex flex-col gap-2`}>{dock}</div>
        </footer>
      )}
    </section>
  );
}
