import { useEffect, useRef } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import {
  List,
  ListCheck,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import { isCurrent } from '../shared/index.ts';
import type { PartMark, PartRow } from '../shape.ts';

function Lead({
  mark,
  number,
}: {
  readonly mark: PartMark;
  readonly number: number;
}) {
  return (
    <ListCheck>
      <span
        aria-hidden
        className={cn(
          'grid size-6 place-items-center rounded-full text-caption text-muted-foreground tabular-nums',
          mark === 'Now' && 'bg-foreground text-background',
        )}
      >
        {mark === 'Done' ? (
          <CheckIcon className="size-4" />
        ) : mark === 'Failed' ? (
          <XIcon className="size-4 text-destructive" />
        ) : (
          number
        )}
      </span>
    </ListCheck>
  );
}

function Step({
  row,
  number,
  title,
  onPlay,
}: {
  readonly row: PartRow;
  readonly number: number;
  readonly title: string;
  readonly onPlay: () => void;
}) {
  const { name, about, mark, why } = row;
  const button = useRef<HTMLButtonElement>(null);
  const isHere = isCurrent(row);
  useEffect(() => {
    if (isHere) button.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isHere]);
  return (
    <ListItem divider="check">
      <button
        {...ROW_DATA}
        ref={button}
        type="button"
        aria-label={name}
        aria-current={mark === 'Now' ? 'step' : undefined}
        title={title}
        onClick={onPlay}
        className={cn(
          rowClass(),
          '[&_[data-list-lead]]:self-start',
          mark === 'Now' && 'bg-foreground/5',
        )}
      >
        <Lead mark={mark} number={number} />
        <ListText>
          <ListTitle>
            <span className="text-pretty whitespace-normal">{name}</span>
          </ListTitle>
          {about !== null && (
            <span className="text-caption text-pretty text-muted-foreground">
              {about}
            </span>
          )}
          {why !== null && (
            <span
              role="alert"
              className="text-caption wrap-anywhere text-destructive"
            >
              {why}
            </span>
          )}
        </ListText>
      </button>
    </ListItem>
  );
}

export function Steps({
  label,
  title,
  rows,
  card = true,
  onPlayFrom,
}: {
  readonly label: string;
  readonly title: string;
  readonly rows: ReadonlyArray<PartRow>;
  readonly card?: boolean;
  readonly onPlayFrom: (step: number) => void;
}) {
  return (
    <List card={card} navigable aria-label={label}>
      {rows.map((row, index) => (
        <Step
          key={index}
          row={row}
          number={index + 1}
          title={title}
          onPlay={() => onPlayFrom(index)}
        />
      ))}
    </List>
  );
}
