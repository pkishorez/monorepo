import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export const CARD =
  'rounded-2xl bg-card p-4 text-card-foreground shadow-card sm:p-5';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn(CARD, className)} />;
}

export function Section({
  title,
  action,
  className,
  children,
}: {
  readonly title: string;
  readonly action?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={cn('space-y-3', className)}>
      <header className="flex min-h-7 items-center gap-2">
        <h2 className="text-label font-medium text-muted-foreground">
          {title}
        </h2>
        {action !== undefined && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

export function Hint({
  tone = 'muted',
  className,
  ...props
}: ComponentProps<'p'> & { readonly tone?: 'muted' | 'error' }) {
  return (
    <p
      {...props}
      className={cn(
        'text-caption text-pretty',
        tone === 'error' ? 'text-destructive' : 'text-muted-foreground',
        className,
      )}
    />
  );
}

export function Empty({ children }: { readonly children: ReactNode }) {
  return (
    <p className="flex min-h-row-2 items-center justify-center rounded-2xl border border-dashed border-border px-4 text-center text-caption text-muted-foreground">
      {children}
    </p>
  );
}
