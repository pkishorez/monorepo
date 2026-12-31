import { CheckIcon, XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ActRow, Lane, PartMark, PartRow } from '../shape.ts';
import { PRESS } from './press.ts';

const LANES: Readonly<Record<Lane, string>> = {
  Starts: 'top-6 bottom-0 rounded-t-full',
  Runs: 'inset-y-0',
  Ends: 'top-0 h-6 rounded-b-full',
};

function Dot({ mark }: { readonly mark: PartMark }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid size-5 place-items-center rounded-full',
        mark === 'None' && 'bg-popover ring-1 ring-border ring-inset',
        mark === 'Done' && 'bg-foreground/10 text-muted-foreground',
        mark === 'Now' && 'bg-foreground text-background',
        mark === 'Failed' && 'bg-destructive text-background',
      )}
    >
      {mark === 'Done' && <CheckIcon className="size-3" />}
      {mark === 'Failed' && <XIcon className="size-3" />}
      {mark === 'Now' && (
        <span className="size-1.5 rounded-full bg-background" />
      )}
    </span>
  );
}

const ACT_CLASS: Readonly<Record<PartMark, string>> = {
  None: 'text-muted-foreground/70',
  Done: 'text-muted-foreground',
  Now: 'text-foreground',
  Failed: 'text-destructive',
};

function Acts({ acts }: { readonly acts: ReadonlyArray<ActRow> }) {
  return (
    <ol aria-label="What it does" className="flex flex-col gap-0.5 pb-1">
      {acts.map(({ says, mark }, index) => (
        <li
          key={index}
          aria-current={mark === 'Now' ? 'step' : undefined}
          className={cn('text-caption wrap-anywhere', ACT_CLASS[mark])}
        >
          {says}
        </li>
      ))}
    </ol>
  );
}

function Part({
  row: { name, mark, took, why, acts, lanes, meanwhile },
  isFirst,
  isLast,
  isBusy,
  onTurn,
  onCutBack,
}: {
  readonly row: PartRow;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly isBusy: boolean;
  readonly onTurn: () => void;
  readonly onCutBack: () => void;
}) {
  const item = useRef<HTMLLIElement>(null);
  const isNow = mark === 'Now';
  useEffect(() => {
    if (isNow || mark === 'Failed')
      item.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isNow, mark]);
  return (
    <li
      ref={item}
      aria-current={isNow ? 'step' : undefined}
      className="flex gap-2 pe-3 ps-4"
    >
      <span className="relative flex w-5 shrink-0 justify-center pt-3 pointer-fine:pt-2">
        {!isFirst && (
          <span
            aria-hidden
            className="absolute top-0 h-3 w-px bg-border pointer-fine:h-2"
          />
        )}
        {!isLast && (
          <span
            aria-hidden
            className="absolute top-8 bottom-0 w-px bg-border pointer-fine:top-7"
          />
        )}
        <Dot mark={mark} />
      </span>
      {lanes.map((lane, index) => (
        <span key={index} aria-hidden className="relative w-1 shrink-0">
          {lane !== null && (
            <span
              className={cn('absolute inset-x-0 bg-warning/60', LANES[lane])}
            />
          )}
        </span>
      ))}
      <div className="flex min-w-0 flex-1 flex-col">
        <button
          type="button"
          aria-expanded={acts !== null}
          disabled={isBusy}
          onClick={onTurn}
          className={cn(
            'flex min-h-11 items-center gap-2 rounded-inset px-2 py-2 text-left pointer-fine:min-h-9 pointer-fine:py-1.5',
            PRESS,
          )}
        >
          <span
            className={cn(
              'min-w-0 flex-1 text-control text-pretty',
              mark === 'Done' && 'text-muted-foreground',
            )}
          >
            {name}
          </span>
          {took !== null && (
            <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
              {took}
            </span>
          )}
        </button>
        <div className="flex flex-col gap-1 px-2 empty:hidden">
          {meanwhile !== null && (
            <span className="pb-1 text-caption text-muted-foreground">
              Meanwhile: {meanwhile}
            </span>
          )}
          {why !== null && (
            <p
              role="alert"
              className="pb-1 text-caption wrap-anywhere text-destructive"
            >
              {why}
            </p>
          )}
          {acts !== null && acts.length > 0 && <Acts acts={acts} />}
          {acts !== null && !isBusy && (
            <span className="pb-2">
              <Button variant="secondary" size="sm" onClick={onCutBack}>
                {isLast ? 'Take it away' : 'Go on from here'}
              </Button>
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export function Story({
  rows,
  isBusy,
  onTurn,
  onCutBack,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly isBusy: boolean;
  readonly onTurn: (at: number | null) => void;
  readonly onCutBack: (to: number) => void;
}) {
  return (
    <ol aria-label="The story" className="flex flex-col">
      {rows.map((row, index) => {
        const isLast = index === rows.length - 1;
        return (
          <Part
            key={index}
            row={row}
            isFirst={index === 0}
            isLast={isLast}
            isBusy={isBusy}
            onTurn={() => onTurn(row.acts === null ? index : null)}
            onCutBack={() => onCutBack(isLast ? index : index + 1)}
          />
        );
      })}
    </ol>
  );
}
