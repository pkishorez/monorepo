import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { ComputerRow } from '../logic/shared/index.ts';
import {
  Failure,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';
import { Standing } from './standing.tsx';

export function ComputersList({
  computers,
  onOpen,
  onChange,
  onDismiss,
}: {
  readonly computers: ReadonlyArray<ComputerRow>;
  readonly onOpen: (computer: string) => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  return (
    <List navigable aria-label="Your Computers" className={INSET_LIST_CLASS}>
      {computers.map((computer) => (
        <ListItem
          key={computer.id}
          divider="dot"
          className={cn(
            INSET_ITEM_CLASS,
            'transition-opacity duration-200 ease-out motion-reduce:transition-none',
            computer.removing && 'pointer-events-none opacity-50',
          )}
        >
          <button
            type="button"
            {...ROW_DATA}
            aria-busy={computer.removing || undefined}
            className={rowClass({ lines: 2 })}
            onClick={() => onOpen(computer.id)}
          >
            <ListDot tone={computer.tone} />
            <ListText>
              <ListTitle>{computer.name}</ListTitle>
              <ListCaption>
                <Standing computer={computer} />
              </ListCaption>
            </ListText>
            <ListChevron />
          </button>
          {computer.failure !== null && (
            <Failure
              className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+20px)]"
              attempt={computer.failure.attempt}
              reason={computer.failure.reason}
              onRetry={() =>
                computer.failure !== null && onChange(computer.failure.change)
              }
              onDismiss={() =>
                computer.failure !== null && onDismiss(computer.failure.id)
              }
            />
          )}
        </ListItem>
      ))}
    </List>
  );
}
