import type { ReactNode } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Section({
  title,
  end,
  children,
  className,
}: {
  readonly title?: ReactNode;
  readonly end?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section className={cn('mt-7', className)}>
      {title !== undefined && (
        <div className="flex items-baseline justify-between gap-3 pb-1.5">
          <h2 className="text-caption font-medium text-muted-foreground">
            {title}
          </h2>
          {end}
        </div>
      )}
      {children}
    </section>
  );
}

export function List({
  label,
  children,
}: {
  readonly label?: string;
  readonly children: ReactNode;
}) {
  return (
    <ul aria-label={label} className="-mx-4">
      {children}
    </ul>
  );
}

const DIVIDER = {
  text: 'before:left-4',
  dot: 'before:left-9',
} as const;

export function Item({
  divider = 'text',
  children,
}: {
  readonly divider?: keyof typeof DIVIDER;
  readonly children: ReactNode;
}) {
  return (
    <li
      className={cn(
        "relative before:pointer-events-none before:absolute before:top-0 before:right-0 before:border-t-(length:--hairline) before:border-border before:content-[''] first:before:hidden",
        DIVIDER[divider],
      )}
    >
      {children}
    </li>
  );
}

export const ROW_CLASS =
  'relative flex min-h-14 items-center gap-3 px-4 py-2.5 text-left';

export const PRESS_CLASS =
  'transition-colors duration-150 ease-out outline-none select-none hover:bg-accent focus-visible:bg-accent active:bg-accent pointer-coarse:active:delay-100 [-webkit-touch-callout:none]';

export function Chevron() {
  return (
    <ChevronRightIcon
      aria-hidden
      className="size-4 shrink-0 text-muted-foreground"
    />
  );
}

export function RowsSkeleton({ rows = 3 }: { readonly rows?: number }) {
  return (
    <div aria-busy className="flex flex-col gap-5 pt-2">
      {Array.from({ length: rows }, (_, at) => (
        <div key={at} className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
