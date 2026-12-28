import type { ReactNode } from 'react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';

export function TabRail({ children }: { readonly children: ReactNode }) {
  return (
    <nav
      aria-label="Connect"
      className="flex w-24 shrink-0 flex-col items-center gap-1 border-r-(length:--hairline) border-border bg-background pt-[max(1rem,var(--safe-top))] pb-[max(1rem,var(--safe-bottom))]"
    >
      <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2 [scrollbar-width:none]">
        {children}
      </div>
    </nav>
  );
}

export function RailTab({
  name,
  icon,
  isCurrent,
  hasNews = false,
  onPress,
}: {
  readonly name: string;
  readonly icon: ReactNode;
  readonly isCurrent: boolean;
  readonly hasNews?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <button
      type="button"
      title={name}
      aria-description={hasNews ? 'Update available' : undefined}
      aria-current={isCurrent ? 'page' : undefined}
      onClick={onPress}
      className="flex h-14 w-20 shrink-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-control px-1 text-muted-foreground outline-none select-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground [&_svg]:size-5.5"
    >
      <span className="relative">
        {icon}
        {hasNews && (
          <StatusDot tone="waiting" className="absolute -top-0.5 -right-1" />
        )}
      </span>
      <span className="max-w-full truncate text-[11px] leading-3.5 font-medium">
        {name}
      </span>
    </button>
  );
}
