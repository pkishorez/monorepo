import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Failure({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <span className={cn('text-caption text-failed-foreground', className)}>
      {children}
    </span>
  );
}
