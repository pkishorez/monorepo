import { CheckIcon, ChevronRightIcon, PlayIcon, XIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowMark, FlowRow } from '../shape.ts';
import { PRESS } from './press.ts';

function Mark({ mark }: { readonly mark: FlowMark }) {
  switch (mark) {
    case 'Checking':
      return <Spinner label="Checking" />;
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
  row: { id, name, about, depth, isGroup, isOpen, count, mark, why },
  isBusy,
  onOpen,
  onFold,
  onCheck,
}: {
  readonly row: FlowRow;
  readonly isBusy: boolean;
  readonly onOpen: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onCheck: (id: string) => void;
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
          'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-inset px-3 py-2 text-left pointer-fine:min-h-9 pointer-fine:py-1.5',
          PRESS,
        )}
      >
        <span aria-hidden className="size-3.5 shrink-0">
          {isGroup && (
            <ChevronRightIcon
              className={cn(
                'size-3.5 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none',
                isOpen && 'rotate-90',
              )}
            />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-control text-pretty">{name}</span>
          {about !== null && isOpen && (
            <span className="text-caption text-pretty text-muted-foreground">
              {about}
            </span>
          )}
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
          size="icon-sm"
          disabled={isBusy}
          aria-label={`Check all of ${name}`}
          onClick={() => onCheck(id)}
        >
          <PlayIcon aria-hidden className="size-3.5" />
        </Button>
      )}
    </li>
  );
}

export function Ready({
  rows,
  said,
  isBusy,
  onOpen,
  onFold,
  onCheck,
  onStop,
}: {
  readonly rows: ReadonlyArray<FlowRow>;
  readonly said: string | null;
  readonly isBusy: boolean;
  readonly onOpen: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onCheck: (id: string | null) => void;
  readonly onStop: () => void;
}) {
  return (
    <section aria-label="Ready flows" className="flex flex-col gap-1.5">
      <div className="flex min-h-control items-center gap-3 px-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-caption text-muted-foreground">
            Or open a ready one
          </h3>
          {said !== null && (
            <span role="status" className="text-caption tabular-nums">
              {said}
            </span>
          )}
        </div>
        <Button
          variant="secondary"
          size="sm"
          labels={['Check all', 'Stop']}
          onClick={isBusy ? onStop : () => onCheck(null)}
        >
          {isBusy ? 'Stop' : 'Check all'}
        </Button>
      </div>
      <ul className="flex flex-col px-1">
        {rows.map((row) => (
          <One
            key={row.id}
            row={row}
            isBusy={isBusy}
            onOpen={onOpen}
            onFold={onFold}
            onCheck={onCheck}
          />
        ))}
      </ul>
    </section>
  );
}
