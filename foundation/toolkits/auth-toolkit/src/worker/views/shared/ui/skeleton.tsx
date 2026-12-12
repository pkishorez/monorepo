import type { ReactNode } from 'react';
import { cx } from './cx.ts';

const pulse = 'bg-muted motion-safe:animate-pulse';

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'block',
        !className?.includes('rounded-') && 'rounded-md',
        pulse,
        className,
      )}
    />
  );
}

export function SkeletonText({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'select-none rounded-md text-transparent [box-decoration-break:clone]',
        pulse,
      )}
    >
      {children}
    </span>
  );
}
