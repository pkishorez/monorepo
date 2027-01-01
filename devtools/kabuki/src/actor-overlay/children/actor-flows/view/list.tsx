import { CheckIcon, PlayIcon, XIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowMark, FlowRow } from '../shape.ts';
import { CHANGED } from '../shared/index.ts';
import { Fold } from './fold.tsx';
import { PRESS } from './press.ts';

interface Presses {
  readonly onOpen: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onPlay: (id: string) => void;
  readonly onTick: (id: string, isSeen: boolean) => void;
}

const calledAs = ({ id, name, isSeen }: FlowRow) =>
  isSeen === null || id === CHANGED ? name : `Changed: ${name}`;

const leftSaid = ({ id, count, isSeen }: FlowRow) => {
  if (id === CHANGED) return isSeen ? 'All checked' : `${count} to check`;
  return isSeen === true ? null : count;
};

function Mark({ mark }: { readonly mark: FlowMark }) {
  switch (mark) {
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

function Group({
  row,
  onFold,
}: { readonly row: FlowRow } & Pick<Presses, 'onFold'>) {
  const { id, name, isOpen, isSeen } = row;
  return (
    <button
      type="button"
      aria-label={calledAs(row)}
      aria-expanded={isOpen}
      onClick={() => onFold(id, !isOpen)}
      className={cn(
        'flex h-11 min-w-0 flex-1 items-center gap-2 rounded-inset ps-2 text-left',
        PRESS,
      )}
    >
      <Fold isOpen={isOpen} />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-control',
          isSeen === true && 'text-muted-foreground',
        )}
      >
        {name}
      </span>
      <span className="text-caption text-muted-foreground tabular-nums">
        {leftSaid(row)}
      </span>
    </button>
  );
}

function One({
  row,
  onOpen,
  onTick,
}: { readonly row: FlowRow } & Pick<Presses, 'onOpen' | 'onTick'>) {
  const { id, name, why, isSeen } = row;
  return (
    <>
      {isSeen === null ? (
        <span aria-hidden className="w-7.5 shrink-0" />
      ) : (
        <label className="grid min-h-11 w-7.5 shrink-0 cursor-pointer place-items-center">
          <Checkbox
            aria-label={`Checked: ${name}`}
            checked={isSeen}
            onCheckedChange={(checked) => onTick(id, checked === true)}
          />
        </label>
      )}
      <button
        type="button"
        aria-label={calledAs(row)}
        onClick={() => onOpen(id)}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-inset py-2 text-left',
          PRESS,
        )}
      >
        <span
          className={cn(
            'text-control text-pretty',
            isSeen === true && 'text-muted-foreground',
          )}
        >
          {name}
        </span>
        {why !== null && (
          <span className="line-clamp-3 text-caption wrap-anywhere text-destructive">
            {why}
          </span>
        )}
      </button>
    </>
  );
}

export function List({
  label,
  rows,
  ...presses
}: {
  readonly label: string;
  readonly rows: ReadonlyArray<FlowRow>;
} & Presses) {
  return (
    <ul aria-label={label} className="flex flex-col">
      {rows.map((row) => (
        <li
          key={row.id}
          style={
            {
              '--depth': row.isGroup ? row.depth : Math.max(0, row.depth - 1),
            } as CSSProperties
          }
          className="flex items-center ps-[calc(var(--depth)*1.125rem)]"
        >
          {row.isGroup ? (
            <Group row={row} onFold={presses.onFold} />
          ) : (
            <One row={row} onOpen={presses.onOpen} onTick={presses.onTick} />
          )}
          <span className="grid w-6 shrink-0 place-items-center">
            <Mark mark={row.mark} />
          </span>
          <Button
            variant="quiet"
            size="icon"
            aria-label={`Play ${calledAs(row)}`}
            onClick={() => presses.onPlay(row.id)}
          >
            <PlayIcon aria-hidden className="size-3.5" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
