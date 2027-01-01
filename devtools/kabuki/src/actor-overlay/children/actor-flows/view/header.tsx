import type { ReactNode } from 'react';

export function Header({
  title,
  said,
  lead,
  children,
}: {
  readonly title: string;
  readonly said: string | null;
  readonly lead?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex h-20 shrink-0 items-center gap-1 px-2">
      {lead}
      <div
        className={
          lead === undefined ? 'min-w-0 flex-1 ps-2' : 'min-w-0 flex-1'
        }
      >
        <h2 className="line-clamp-2 text-label text-pretty">{title}</h2>
        <p
          role="status"
          className="truncate text-caption text-muted-foreground tabular-nums"
        >
          {said}
        </p>
      </div>
      {children}
    </div>
  );
}
