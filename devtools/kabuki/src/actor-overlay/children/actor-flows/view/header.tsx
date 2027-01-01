import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Header({
  title,
  said,
  back,
  children,
}: {
  readonly title: ReactNode;
  readonly said?: string | null;
  readonly back?: ReactNode;
  readonly children: ReactNode;
}) {
  const isFirst = back === undefined;
  return (
    <div
      className={cn(
        'flex h-20 shrink-0 items-center gap-1 pe-(--close-room,0.75rem)',
        isFirst ? 'ps-5' : 'ps-2',
      )}
    >
      {back}
      <div className="min-w-0 flex-1">
        <h2
          className={
            isFirst ? 'truncate text-lede' : 'line-clamp-2 text-bar text-pretty'
          }
        >
          {title}
        </h2>
        {said !== undefined && (
          <p
            role="status"
            className="truncate text-caption text-muted-foreground tabular-nums"
          >
            {said}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
