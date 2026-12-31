import type { ReactNode } from 'react';
import { cn, useLarge } from '@kestack/web-platform/ui/foundations';

export function Card({
  isSeeThrough = false,
  children,
}: {
  readonly isSeeThrough?: boolean;
  readonly children: ReactNode;
}) {
  const isPhone = !useLarge();
  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col rounded-[inherit]',
        isSeeThrough ? 'bg-popover/85 backdrop-blur-md' : 'bg-popover',
      )}
    >
      {isPhone && !isSeeThrough && (
        <span
          aria-hidden
          className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-foreground/15"
        />
      )}
      {children}
    </div>
  );
}
