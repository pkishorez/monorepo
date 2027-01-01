import { useEffect, useRef } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { isCurrent } from '../shared/index.ts';
import type { PartRow } from '../shape.ts';
import { Marker } from './marker.tsx';
import { PRESS } from './press.ts';

function Step({
  row,
  number,
  isLast,
  onPlay,
}: {
  readonly row: PartRow;
  readonly number: number;
  readonly isLast: boolean;
  readonly onPlay: () => void;
}) {
  const { name, about, mark, why } = row;
  const item = useRef<HTMLLIElement>(null);
  const isHere = isCurrent(row);
  useEffect(() => {
    if (isHere) item.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isHere]);
  return (
    <li
      ref={item}
      aria-current={mark === 'Now' ? 'step' : undefined}
      className="relative flex flex-col"
    >
      {!isLast && (
        <span
          aria-hidden
          className={cn(
            'absolute start-[1.0625rem] top-8.5 -bottom-1.5 w-px',
            mark === 'Done' ? 'bg-foreground/40' : 'bg-border',
          )}
        />
      )}
      <button
        type="button"
        aria-label={name}
        title="Play from here"
        onClick={onPlay}
        className={cn(
          'flex min-h-11 items-start gap-3 rounded-inset px-2 py-2.5 text-left',
          PRESS,
          mark === 'Now' && 'bg-foreground/5',
        )}
      >
        <Marker mark={mark} number={number} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-control text-pretty">{name}</span>
          {about !== null && (
            <span className="text-caption text-pretty text-muted-foreground">
              {about}
            </span>
          )}
        </span>
      </button>
      {why !== null && (
        <p
          role="alert"
          className="ps-10 pe-2 pb-2 text-caption wrap-anywhere text-destructive"
        >
          {why}
        </p>
      )}
    </li>
  );
}

export function Steps({
  rows,
  onPlayFrom,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly onPlayFrom: (step: number) => void;
}) {
  return (
    <ol aria-label="Steps" className="flex flex-col px-2">
      {rows.map((row, index) => (
        <Step
          key={index}
          row={row}
          number={index + 1}
          isLast={index === rows.length - 1}
          onPlay={() => onPlayFrom(index)}
        />
      ))}
    </ol>
  );
}
