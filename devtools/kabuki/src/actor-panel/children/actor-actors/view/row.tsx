import { ChevronRightIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Entry } from '../shape.ts';

export const COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-4 @md:gap-x-6';

const INDENT = 'ps-[calc(var(--depth)*1.5rem+2.25rem)]';

const HAIRLINE =
  "after:pointer-events-none after:absolute after:end-0 after:bottom-0 after:start-[calc(var(--depth)*1.5rem+2.25rem)] after:border-b-(length:--hairline) after:border-border after:content-['']";

const LINE =
  'before:absolute before:left-3 before:border-l before:border-border';

const ELBOW =
  'after:absolute after:top-1/2 after:left-3 after:w-3 after:border-t after:border-border';

const PRESS =
  'touch-manipulation outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5';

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
            'relative w-6 shrink-0',
            on && cn(LINE, 'before:inset-y-0'),
          )}
        />
      ))}
      <span
        aria-hidden
        className={cn(
          'relative w-6 shrink-0',
          LINE,
          ELBOW,
          last ? 'before:top-0 before:bottom-1/2' : 'before:inset-y-0',
        )}
      />
    </>
  );
}

function State({
  tone,
  children,
}: {
  readonly tone: Entry['tone'];
  readonly children: string;
}) {
  const [changes, setChanges] = useState(0);
  const was = useRef(children);
  useEffect(() => {
    if (was.current === children) return;
    was.current = children;
    setChanges((count) => count + 1);
  }, [children]);
  if (children === '') return <span />;
  return (
    <Badge
      key={changes}
      variant={tone === 'failed' ? 'destructive' : 'secondary'}
      className={cn(
        'h-5 shrink-0 gap-1.5 justify-self-start',
        changes > 0 && 'animate-state-flash',
      )}
    >
      {tone === 'busy' && (
        <span aria-hidden className="size-1.5 rounded-full bg-changed" />
      )}
      {children}
    </Badge>
  );
}

export function Header() {
  return (
    <li
      aria-hidden
      className="col-span-full hidden min-h-row grid-cols-subgrid items-end border-b-(length:--hairline) border-border pe-1 ps-9 pb-1.5 text-caption text-muted-foreground @md:grid"
    >
      <span>Actor</span>
      <span>State</span>
      <span className="text-right">Actions</span>
      <span className="w-row" />
    </li>
  );
}

export function Row({
  entry,
  end,
  onTurn,
  onOpen,
}: {
  readonly entry: Entry;
  readonly end: ReactNode;
  readonly onTurn: () => void;
  readonly onOpen: (() => void) | null;
}) {
  const { open, name, detail, note, tone, actions, actionsSaid } = entry;
  return (
    <li
      style={{ '--depth': entry.depth } as CSSProperties}
      className={cn(
        'relative col-span-full grid min-h-row grid-cols-subgrid pe-1 transition-colors duration-150 ease-out pointer-fine:hover:bg-foreground/5',
        HAIRLINE,
        entry.marked && 'bg-located/10 pointer-fine:hover:bg-located/15',
        entry.chosen && 'bg-foreground/8 pointer-fine:hover:bg-foreground/8',
      )}
    >
      <div className="pointer-events-none absolute inset-y-0 start-3 flex">
        <Guides guides={entry.guides} last={entry.last} />
        {open === null ? (
          <span aria-hidden className="w-6 shrink-0" />
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${open ? 'Fold' : 'Unfold'} ${name}`}
            onClick={onTurn}
            className={cn(
              'pointer-events-auto grid w-6 shrink-0 place-items-center rounded-inset text-muted-foreground pointer-fine:hover:text-foreground',
              PRESS,
            )}
          >
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none',
                open && 'rotate-90',
              )}
            />
          </button>
        )}
      </div>
      <button
        type="button"
        {...(onOpen === null
          ? { 'aria-expanded': open ?? false }
          : {
              'aria-label': `Open ${detail === null ? name : `${name} ${detail}`}`,
              'aria-current': entry.chosen ? ('page' as const) : undefined,
            })}
        onClick={onOpen ?? onTurn}
        className={cn(
          'col-span-3 grid grid-cols-subgrid items-center py-1.5 text-left text-control',
          INDENT,
          PRESS,
        )}
      >
        <span className="flex min-w-0 flex-col @md:flex-row @md:items-baseline @md:gap-2">
          <span className="min-w-0 truncate @md:shrink-0">{name}</span>
          {detail !== null && (
            <span
              title={detail}
              className="min-w-0 truncate text-caption text-muted-foreground tabular-nums @md:text-label @md:font-normal"
            >
              {detail}
            </span>
          )}
        </span>
        <State tone={tone}>{note}</State>
        <span
          title={actionsSaid ?? undefined}
          className="min-w-8 text-right text-label font-normal text-muted-foreground tabular-nums"
        >
          {actions}
        </span>
      </button>
      {end}
    </li>
  );
}
