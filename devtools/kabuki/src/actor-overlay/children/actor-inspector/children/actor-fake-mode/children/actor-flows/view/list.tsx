import { CheckIcon, PlayIcon, XIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowMark, FlowRow } from '../shape.ts';
import { Fold } from './fold.tsx';
import { PRESS } from './press.ts';

function Mark({ mark }: { readonly mark: FlowMark }) {
  switch (mark) {
    case 'Checking':
      return <Spinner label="Running" />;
    case 'Passed':
      return (
        <CheckIcon
          aria-label="Passed"
          className="size-4 text-muted-foreground"
        />
      );
    case 'Failed':
      return <XIcon aria-label="Failed" className="size-4 text-destructive" />;
    case 'None':
      return null;
  }
}

function One({
  row: { id, name, depth, isGroup, isOpen, count, mark, why },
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
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-control text-pretty">{name}</span>
          {why !== null && (
            <span className="text-caption wrap-anywhere text-destructive">
              {why}
            </span>
          )}
        </span>
        {isGroup && mark === 'None' && (
          <span className="text-caption text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
        <Mark mark={mark} />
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
