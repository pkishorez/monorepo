import { CrosshairIcon, LocateFixedIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { GestureProvider } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Stack,
  StackNext,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  canPick,
  isPicking,
  markedOf,
  openedName,
  rowsOf,
} from '../shared/index.ts';
import type { ActorsShape, Entry } from '../shape.ts';
import { COLUMNS, Header, Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof ActorsShape> & {
  readonly instance: ReactNode;
};

const titleOf = ({ name, detail }: Entry) =>
  detail === null ? name : `${name} ${detail}`;

function Target({
  entry,
  onPress,
}: {
  readonly entry: Entry;
  readonly onPress: () => void;
}) {
  const label = entry.marked
    ? `Clear the box around ${titleOf(entry)}`
    : `Show ${titleOf(entry)} on the page`;
  return (
    <button
      type="button"
      aria-pressed={entry.marked}
      aria-label={label}
      title={label}
      onClick={onPress}
      className={cn(
        'grid w-row shrink-0 touch-manipulation place-items-center self-stretch text-muted-foreground outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:text-foreground',
        entry.marked && 'text-located pointer-fine:hover:text-located',
      )}
    >
      <LocateFixedIcon aria-hidden className="size-4" />
    </button>
  );
}

function Bar({
  picking,
  marked,
  onPick,
  onClear,
}: {
  readonly picking: boolean;
  readonly marked: string | null;
  readonly onPick: () => void;
  readonly onClear: () => void;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 px-3">
      <Button
        variant={picking ? 'primary' : 'secondary'}
        size="sm"
        aria-pressed={picking}
        onClick={onPick}
      >
        <CrosshairIcon aria-hidden />
        {picking ? 'Tap the page…' : 'Pick'}
      </Button>
      {marked !== null && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Clear the box around ${marked}`}
          className="min-w-0 text-located"
          onClick={onClear}
        >
          <span className="truncate">{marked}</span>
          <XIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}

function Tree(self: Omit<BodyProps, 'instance'>) {
  const { send } = self;
  const picking = isPicking(self);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {canPick(self) && (
        <Bar
          picking={picking}
          marked={markedOf(self)}
          onPick={() =>
            send(picking ? { _tag: 'PickStopped' } : { _tag: 'PickStarted' })
          }
          onClear={() => send({ _tag: 'Cleared' })}
        />
      )}
      <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <ul aria-label="Actors" className={cn(COLUMNS, 'pb-4')}>
          <Header />
          {rowsOf(self).map((entry) => {
            const { id, address } = entry;
            return (
              <Row
                key={id}
                entry={entry}
                onTurn={() => send({ _tag: 'Turned', id })}
                onOpen={
                  address === null
                    ? null
                    : () => send({ _tag: 'Opened', address })
                }
                end={
                  address === null || !entry.drawn ? (
                    <span aria-hidden className="w-row shrink-0" />
                  ) : (
                    <Target
                      entry={entry}
                      onPress={() =>
                        send(
                          entry.marked
                            ? { _tag: 'Cleared' }
                            : { _tag: 'Located', address },
                        )
                      }
                    />
                  )
                }
              />
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function Body({ instance, ...self }: BodyProps) {
  const { props, send } = self;
  const close = () => send({ _tag: 'Closed' });
  if (props.wide === 'trail')
    return (
      <>
        <Tree {...self} />
        <TrailNext onOpenChange={close}>
          {instance !== null && (
            <Trail>
              <TrailScreen name={openedName(self)}>{instance}</TrailScreen>
            </Trail>
          )}
        </TrailNext>
      </>
    );
  return (
    <GestureProvider>
      <Stack>
        <StackScreen>
          <Tree {...self} />
        </StackScreen>
        <StackNext onOpenChange={close}>{instance}</StackNext>
      </Stack>
    </GestureProvider>
  );
}
