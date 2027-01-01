import { PlayIcon, SquareDashedIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  List,
  ListCheck,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CHANGED } from '../shared/index.ts';
import type { FlowRow } from '../shape.ts';
import { Fold, Mark } from './lead.tsx';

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

const START = 1;

const STEP = 1.25;

const startsAt = (depth: number) =>
  ({ '--start': `${START + depth * STEP}rem` }) as CSSProperties;

const ROW = cn(rowClass(), 'w-auto min-w-0 flex-1 pe-2 lg:w-auto lg:pe-2');

function Group({
  row,
  onFold,
}: { readonly row: FlowRow } & Pick<Presses, 'onFold'>) {
  const { id, name, isOpen, mark } = row;
  return (
    <button
      {...ROW_DATA}
      type="button"
      aria-label={calledAs(row)}
      aria-expanded={isOpen}
      onClick={() => onFold(id, !isOpen)}
      className={cn(ROW, 'ps-(--start) lg:ps-(--start)')}
    >
      <Fold isOpen={isOpen} />
      <ListText>
        <ListTitle>{name}</ListTitle>
      </ListText>
      {mark === 'Failed' && <Mark mark={mark} />}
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
  const { id, name, why, mark, isSeen, states } = row;
  return (
    <>
      {isSeen !== null && (
        <label className="flex min-h-row shrink-0 cursor-pointer self-stretch py-2.5 ps-(--start) pe-3 pointer-fine:py-2">
          <ListCheck>
            <Checkbox
              aria-label={`Checked: ${name}`}
              checked={isSeen}
              onCheckedChange={(checked) => onTick(id, checked === true)}
            />
          </ListCheck>
        </label>
      )}
      <button
        {...ROW_DATA}
        type="button"
        aria-label={calledAs(row)}
        onClick={() => onOpen(id)}
        className={cn(
          ROW,
          isSeen === null ? 'ps-(--start) lg:ps-(--start)' : 'ps-0 lg:ps-0',
        )}
      >
        {isSeen === null && (
          <ListCheck>
            {states > 0 && mark === 'None' ? (
              <SquareDashedIcon
                aria-hidden
                className="size-4 text-muted-foreground"
              />
            ) : (
              <Mark mark={mark} />
            )}
          </ListCheck>
        )}
        <ListText>
          <ListTitle>
            <span className="font-normal text-pretty whitespace-normal">
              {name}
            </span>
          </ListTitle>
          {why !== null && (
            <span className="line-clamp-3 text-caption wrap-anywhere text-destructive">
              {why}
            </span>
          )}
        </ListText>
        {states > 0 && (
          <span className="text-caption text-muted-foreground tabular-nums">
            {states === 1 ? '1 state' : `${states} states`}
          </span>
        )}
      </button>
    </>
  );
}

export function FlowRows({
  label,
  rows,
  ...presses
}: {
  readonly label: string;
  readonly rows: ReadonlyArray<FlowRow>;
} & Presses) {
  return (
    <List card navigable aria-label={label}>
      {rows.map((row) => (
        <ListItem key={row.id} divider="none">
          <div
            style={startsAt(
              row.isGroup ? row.depth : Math.max(0, row.depth - 1),
            )}
            className="flex items-center pe-1"
          >
            {row.isGroup ? (
              <Group row={row} onFold={presses.onFold} />
            ) : (
              <One row={row} onOpen={presses.onOpen} onTick={presses.onTick} />
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Play ${calledAs(row)}`}
              className="text-muted-foreground"
              onClick={() => presses.onPlay(row.id)}
            >
              <PlayIcon aria-hidden />
            </Button>
          </div>
        </ListItem>
      ))}
    </List>
  );
}
