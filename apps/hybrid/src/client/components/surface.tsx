import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

/*
 * The few surfaces every page is built from, so they all read alike: a
 * card raised off the page, a section with a quiet label over it, and a
 * line of help in the caption's size.
 */

/** A card's look, for an element that is a form or a section rather than a `div`. */
export const CARD =
  'rounded-2xl bg-card p-4 text-card-foreground shadow-card sm:p-5';

/** A card: the card's color, rounded, raised by a ring rather than a border. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn(CARD, className)} />;
}

/** A part of a page: a quiet label, an action at its end, and what it holds. */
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

/** A line of help, or what just happened, under what it is about. */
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

/** Nothing here yet: one quiet line in a dashed frame, as tall as a row. */
export function Empty({ children }: { readonly children: ReactNode }) {
  return (
    <p className="flex min-h-row-2 items-center justify-center rounded-2xl border border-dashed border-border px-4 text-center text-caption text-muted-foreground">
      {children}
    </p>
  );
}
