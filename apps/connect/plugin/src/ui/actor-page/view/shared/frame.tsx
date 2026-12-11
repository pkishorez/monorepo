import type { ReactNode, Ref } from 'react';
import { GUTTER, HAIRLINE } from './classes.js';

export function Frame({
  title,
  end,
  under = false,
  children,
}: {
  readonly title: ReactNode;
  readonly end?: Ref<HTMLDivElement>;
  readonly under?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      data-place="page"
      className="@container/page flex h-full min-h-0 flex-col bg-background text-foreground"
    >
      <header
        data-under={under || undefined}
        className={`relative z-sticky shrink-0 bg-background pt-[calc(0.75rem+var(--safe-top,env(safe-area-inset-top)))] ${HAIRLINE} after:bottom-0 after:border-b-(length:--hairline) data-under:after:opacity-100`}
      >
        <div className={`${GUTTER} flex h-16 items-start gap-2`}>
          <div className="grid min-w-0 flex-1 *:[grid-area:1/1]">{title}</div>
          <div
            ref={end}
            className="-mr-2.5 flex shrink-0 items-center gap-1 empty:hidden"
          />
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden *:absolute *:inset-0">
        {children}
      </div>
    </section>
  );
}
