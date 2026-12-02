import type { ReactNode } from 'react';
import { Panel } from './panel.tsx';

/*
 * The frame a page's examples sit in: a grid of cards, each a
 * stage for the example, its title, what to try, and the line of code
 * that makes it different.
 */

export function Cards({ children }: { readonly children: ReactNode }) {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </Panel>
  );
}

export function Card({
  title,
  about,
  code,
  children,
}: {
  readonly title: string;
  readonly about: string;
  readonly code?: string;
  readonly children: ReactNode;
}) {
  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4">
      <div className="flex min-h-28 items-center justify-center rounded-lg bg-muted/50 p-4">
        {children}
      </div>
      <div className="space-y-1">
        <h4 className="text-label">{title}</h4>
        <p className="text-caption text-muted-foreground">{about}</p>
      </div>
      {code !== undefined && (
        <code className="truncate font-mono text-caption text-muted-foreground">
          {code}
        </code>
      )}
    </article>
  );
}
