import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

const LINE = 'before:absolute before:left-[11px] before:border-l';

const ELBOW =
  'after:absolute after:top-1/2 after:left-[11px] after:w-[7px] after:border-t';

function Guides({
  guides,
  last,
}: {
  readonly guides: ReadonlyArray<boolean> | null;
  readonly last: boolean;
}) {
  if (guides === null) return null;
  return (
    <>
      {guides.map((on, at) => (
        <span
          key={at}
          aria-hidden
          className={cn(
            'relative w-[18px] shrink-0 before:border-border',
            on && cn(LINE, 'before:inset-y-0'),
          )}
        />
      ))}
      <span
        aria-hidden
        className={cn(
          'relative w-[18px] shrink-0 before:border-border after:border-border',
          LINE,
          ELBOW,
          last ? 'before:top-0 before:bottom-1/2' : 'before:inset-y-0',
        )}
      />
    </>
  );
}

export function Note({
  tone,
  children,
}: {
  readonly tone?: 'busy' | 'failed' | 'changed' | null;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'shrink-0 text-caption whitespace-nowrap text-muted-foreground tabular-nums',
        (tone === 'busy' || tone === 'changed') && 'text-changed',
        tone === 'failed' && 'text-destructive',
      )}
    >
      {children}
    </span>
  );
}

const BODY =
  'flex min-w-0 flex-1 items-center gap-1 rounded-control py-2 pr-2 text-left text-control';

export function Row({
  guides = null,
  last = true,
  open,
  name,
  detail = null,
  lit = false,
  note,
  end,
  onTurn,
}: {
  readonly guides?: ReadonlyArray<boolean> | null;
  readonly last?: boolean;
  readonly open: boolean | null;
  readonly name: string;
  readonly detail?: string | null;
  readonly lit?: boolean;
  readonly note?: ReactNode;
  readonly end?: ReactNode;
  readonly onTurn: () => void;
}) {
  const said = (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className="line-clamp-2 min-w-0 wrap-anywhere">
        {name}
        {detail !== null && (
          <span className="text-muted-foreground"> {detail}</span>
        )}
      </span>
      {note}
    </span>
  );
  return (
    <li
      className={cn(
        'flex min-h-control items-stretch rounded-control transition-colors duration-150 ease-out',
        lit
          ? 'bg-secondary'
          : open !== null && 'pointer-fine:hover:bg-foreground/4',
      )}
    >
      <Guides guides={guides} last={last} />
      {open === null ? (
        <div className={cn(BODY, 'pl-6')}>{said}</div>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          onClick={onTurn}
          className={cn(
            BODY,
            'touch-manipulation outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-ring',
          )}
        >
          <span className="grid w-5 shrink-0 place-items-center text-muted-foreground">
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none',
                open && 'rotate-90',
              )}
            />
          </span>
          {said}
        </button>
      )}
      {end}
    </li>
  );
}
