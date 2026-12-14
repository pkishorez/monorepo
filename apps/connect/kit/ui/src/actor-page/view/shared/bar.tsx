import type { ReactNode, Ref } from 'react';
import { GUTTER, HAIRLINE, WIDE } from './classes.js';

export function Bar({
  title,
  end,
  slot,
  under,
  wide = false,
}: {
  readonly title: ReactNode;
  readonly end?: ReactNode;
  readonly slot?: Ref<HTMLDivElement> | undefined;
  readonly under: boolean;
  readonly wide?: boolean;
}) {
  return (
    <header
      data-under={under || undefined}
      className={`relative z-sticky shrink-0 bg-background pt-[calc(0.75rem+var(--safe-top,env(safe-area-inset-top)))] ${HAIRLINE} after:bottom-0 after:border-b-(length:--hairline) data-under:after:opacity-100`}
    >
      <div className={`${wide ? WIDE : GUTTER} flex h-16 items-start gap-2`}>
        <div className="min-w-0 flex-1">{title}</div>
        <div
          ref={slot}
          className="-mr-2.5 flex shrink-0 items-center gap-1 empty:hidden"
        >
          {end}
        </div>
      </div>
    </header>
  );
}
