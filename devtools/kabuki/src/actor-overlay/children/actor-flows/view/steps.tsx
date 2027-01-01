import { useEffect, useRef } from 'react';
import { CheckIcon, ChevronRightIcon, XIcon } from 'lucide-react';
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
import { cn } from '@kestack/web-platform/ui/foundations';
import { isCurrent } from '../shared/index.ts';
import type { ActRow, PartMark, PartRow } from '../shape.ts';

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

const useInSight = (isHere: boolean) => {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isHere) button.current?.scrollIntoView?.({ block: 'nearest' });
  }, [isHere]);
  return button;
};

function ActLead({ mark }: { readonly mark: PartMark }) {
  return (
    <span
      aria-hidden
      className="grid size-6 shrink-0 place-items-center text-muted-foreground"
    >
      {mark === 'Done' ? (
        <CheckIcon className="size-3.5" />
      ) : mark === 'Failed' ? (
        <XIcon className="size-3.5 text-destructive" />
      ) : (
        <span
          className={cn(
            'size-1.5 rounded-full',
            mark === 'Now' ? 'size-2.5 bg-foreground' : 'bg-foreground/25',
          )}
        />
      )}
    </span>
  );
}

function One({
  row,
  onPlay,
}: {
  readonly row: ActRow;
  readonly onPlay: () => void;
}) {
  const { text, mark } = row;
  const button = useInSight(isCurrent(row));
  return (
    <li>
      <button
        {...ROW_DATA}
        ref={button}
        type="button"
        aria-label={text}
        aria-current={mark === 'Now' ? 'step' : undefined}
        title="Play from here"
        onClick={onPlay}
        className={cn(
          rowClass(),
          'gap-2 ps-12 text-caption lg:ps-12',
          mark === 'Now' ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        <ActLead mark={mark} />
        <span className="line-clamp-2 min-w-0 flex-1 text-pretty wrap-anywhere">
          {text}
        </span>
      </button>
    </li>
  );
}

interface Presses {
  readonly onPlayFrom: (step: number, act?: number) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
}

function Step({
  row,
  step,
  title,
  onPlayFrom,
  onFold,
}: {
  readonly row: PartRow;
  readonly step: number;
  readonly title: string;
} & Presses) {
  const { id, name, about, mark, why, acts, count, isOpen } = row;
  const button = useInSight(isCurrent(row));
  return (
    <ListItem divider="check">
      <div className={cn('flex', mark === 'Now' && 'bg-foreground/5')}>
        <button
          {...ROW_DATA}
          ref={button}
          type="button"
          aria-label={name}
          aria-current={mark === 'Now' ? 'step' : undefined}
          title={title}
          onClick={() => onPlayFrom(step)}
          className={cn(
            rowClass(),
            'w-auto min-w-0 flex-1 lg:w-auto [&_[data-list-lead]]:self-start',
          )}
        >
          <Lead mark={mark} number={step + 1} />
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
        {acts.length > 0 && (
          <Button
            variant="ghost"
            aria-label={`Actions of ${name}`}
            aria-expanded={isOpen}
            title={isOpen ? 'Hide its actions' : 'Show its actions'}
            className="shrink-0 gap-1 self-center px-3 text-caption font-normal text-muted-foreground tabular-nums"
            onClick={() => onFold(id, !isOpen)}
          >
            {count}
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'size-4 transition-transform duration-150 ease-out motion-reduce:transition-none',
                isOpen && 'rotate-90',
              )}
            />
          </Button>
        )}
      </div>
      {isOpen && acts.length > 0 && (
        <ul aria-label={`Actions of ${name}`} className="pb-1">
          {acts.map((one) => (
            <One
              key={one.act}
              row={one}
              onPlay={() => onPlayFrom(step, one.act)}
            />
          ))}
        </ul>
      )}
    </ListItem>
  );
}

export function Steps({
  label,
  title,
  rows,
  card = true,
  ...presses
}: {
  readonly label: string;
  readonly title: string;
  readonly rows: ReadonlyArray<PartRow>;
  readonly card?: boolean;
} & Presses) {
  return (
    <List card={card} navigable aria-label={label}>
      {rows.map((row, step) => (
        <Step key={row.id} row={row} step={step} title={title} {...presses} />
      ))}
    </List>
  );
}
