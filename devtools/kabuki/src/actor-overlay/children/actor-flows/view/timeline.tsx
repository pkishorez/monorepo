import { useEffect, useRef } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { isCurrent } from '../shared/index.ts';
import type { ActRow, PartMark, PartRow } from '../shape.ts';
import { Marker } from './marker.tsx';
import { PRESS } from './press.ts';

const ACT_CLASS: Readonly<Record<PartMark, string>> = {
  None: 'text-muted-foreground',
  Done: 'text-muted-foreground',
  Now: 'text-foreground',
  Failed: 'text-destructive',
};

const DOT_CLASS: Readonly<Record<PartMark, string>> = {
  None: 'border border-muted-foreground/50',
  Done: 'bg-muted-foreground/50',
  Now: 'bg-foreground',
  Failed: 'bg-destructive',
};

function Act({ act: { says, mark } }: { readonly act: ActRow }) {
  return (
    <li
      aria-current={mark === 'Now' ? 'step' : undefined}
      className={cn(
        'flex items-baseline gap-2 text-caption transition-colors duration-150 ease-out',
        ACT_CLASS[mark],
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-1.5 shrink-0 -translate-y-px rounded-full',
          DOT_CLASS[mark],
        )}
      />
      <span className="min-w-0 wrap-anywhere">{says}</span>
    </li>
  );
}

function Stop({
  row,
  number,
  isLast,
  isScrubbed,
  onSeek,
}: {
  readonly row: PartRow;
  readonly number: number;
  readonly isLast: boolean;
  readonly isScrubbed: boolean;
  readonly onSeek: () => void;
}) {
  const { name, about, mark, why, acts } = row;
  const item = useRef<HTMLLIElement>(null);
  const isOpen = isCurrent(row);
  useEffect(() => {
    if (isOpen || isScrubbed)
      item.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, isScrubbed]);
  return (
    <li
      ref={item}
      aria-current={mark === 'Now' ? 'step' : undefined}
      className={cn('relative flex flex-col', isOpen && 'pb-2')}
    >
      {!isLast && (
        <span
          aria-hidden
          className={cn(
            'absolute start-[1.0625rem] top-8.5 -bottom-1.5 w-px pointer-fine:top-7 pointer-fine:-bottom-1',
            mark === 'Done' ? 'bg-foreground/40' : 'bg-border',
          )}
        />
      )}
      <button
        type="button"
        aria-label={name}
        title="Go here"
        onClick={onSeek}
        className={cn(
          'flex min-h-11 items-start gap-3 rounded-inset px-2 py-2.5 text-left pointer-fine:min-h-8 pointer-fine:py-1.5',
          PRESS,
          isScrubbed && 'bg-foreground/6',
        )}
      >
        <Marker mark={mark} number={number} />
        <span
          className={cn(
            'min-w-0 flex-1 text-control',
            isOpen ? 'text-pretty' : 'truncate text-muted-foreground',
          )}
        >
          {name}
        </span>
      </button>
      {isOpen && (
        <div className="flex flex-col gap-1.5 ps-10 pe-2">
          {about !== null && (
            <p className="text-caption text-pretty text-muted-foreground">
              {about}
            </p>
          )}
          {acts.length > 0 && (
            <ol aria-label="What it does" className="flex flex-col gap-1">
              {acts.map((act, index) => (
                <Act key={index} act={act} />
              ))}
            </ol>
          )}
          {why !== null && (
            <p
              role="alert"
              className="text-caption wrap-anywhere text-destructive"
            >
              {why}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function Timeline({
  rows,
  at,
  onSeek,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly at: number | null;
  readonly onSeek: (to: number) => void;
}) {
  return (
    <ol aria-label="Timeline" className="flex flex-col px-2">
      {rows.map((row, index) => (
        <Stop
          key={index}
          row={row}
          number={index + 1}
          isLast={index === rows.length - 1}
          isScrubbed={index === at}
          onSeek={() => onSeek(index)}
        />
      ))}
    </ol>
  );
}
