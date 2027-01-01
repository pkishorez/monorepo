import { PlayIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowRow } from '../shape.ts';
import { FlowLine } from './flow-line.tsx';
import { Fold } from './fold.tsx';
import { PRESS } from './press.ts';

function One({
  row,
  isBusy,
  onOpen,
  onFold,
  onRun,
}: {
  readonly row: FlowRow;
  readonly isBusy: boolean;
  readonly onOpen: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onRun: (id: string) => void;
}) {
  const { id, name, depth, isGroup, isOpen, count, mark } = row;
  return (
    <li
      style={
        { '--depth': isGroup ? depth : Math.max(0, depth - 1) } as CSSProperties
      }
      className="flex items-center ps-[calc(var(--depth)*1.375rem)]"
    >
      <button
        type="button"
        aria-label={name}
        aria-expanded={isGroup ? isOpen : undefined}
        disabled={isBusy && !isGroup}
        onClick={() => (isGroup ? onFold(id, !isOpen) : onOpen(id))}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-inset px-2 py-2 text-left pointer-fine:min-h-9 pointer-fine:py-1.5',
          PRESS,
        )}
      >
        <span aria-hidden className="size-3.5 shrink-0">
          {isGroup && <Fold isOpen={isOpen} />}
        </span>
        <FlowLine row={row} />
        {isGroup && mark === 'None' && (
          <span className="text-caption text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </button>
      {isGroup && (
        <Button
          variant="quiet"
          size="icon"
          disabled={isBusy}
          aria-label={`Run ${name}`}
          onClick={() => onRun(id)}
        >
          <PlayIcon aria-hidden className="size-3.5" />
        </Button>
      )}
    </li>
  );
}

export function List({
  rows,
  isBusy,
  onOpen,
  onFold,
  onRun,
}: {
  readonly rows: ReadonlyArray<FlowRow>;
  readonly isBusy: boolean;
  readonly onOpen: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onRun: (id: string) => void;
}) {
  return (
    <ul aria-label="Flows" className="flex flex-col px-2">
      {rows.map((row) => (
        <One
          key={row.id}
          row={row}
          isBusy={isBusy}
          onOpen={onOpen}
          onFold={onFold}
          onRun={onRun}
        />
      ))}
    </ul>
  );
}
