import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type { AppsShape } from '../shape.ts';
import {
  appCards,
  failureMessage,
  isLoading,
  updates,
} from '../shared/index.ts';
import type { AppCard } from '../shared/index.ts';

type Send = ViewPropsOf<typeof AppsShape>['send'];

function Card({ card, send }: { readonly card: AppCard; readonly send: Send }) {
  const { id, name, description, version, openable } = card;
  return (
    <section
      aria-label={name}
      className="flex flex-col rounded-card ring-1 ring-border"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-control bg-muted text-control font-semibold"
        >
          {name.slice(0, 1)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-control">{name}</span>
          <span className="truncate text-label text-muted-foreground">
            {description} · {version}
          </span>
        </span>
        {openable && (
          <Button size="sm" onClick={() => send({ _tag: 'AppOpened', id })}>
            Open
          </Button>
        )}
      </div>
      <div className="ml-16 flex flex-col divide-y divide-border pr-4 pb-1">
        {card.computers.map((computer) => (
          <SwitchRow
            key={computer.computerId}
            title={computer.name}
            caption={computer.away ?? undefined}
            checked={computer.enabled}
            onCheckedChange={(enabled: boolean) =>
              send({
                _tag: 'ComputerTurned',
                id,
                computerId: computer.computerId,
                enabled,
              })
            }
          />
        ))}
      </div>
    </section>
  );
}

function LoadingCard() {
  return (
    <section className="flex flex-col gap-3 rounded-card px-4 py-3 ring-1 ring-border">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-control" />
        <span className="flex flex-col gap-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3.5 w-48" />
        </span>
      </div>
      <Skeleton className="ml-13 h-11" />
    </section>
  );
}

export function Body({
  root,
  model,
  data,
  send,
  opened,
}: ViewPropsOf<typeof AppsShape> & {
  readonly opened: ReadonlyArray<ReactNode>;
}) {
  const cards = appCards({ data });
  const failure = failureMessage({ data });
  const newer = updates({ data });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Stack
        over={opened.length > 0 ? opened : null}
        onBack={() => send({ _tag: 'AppClosed' })}
      >
        <div className="flex flex-col gap-4 pt-4">
          {model.refused !== null && (
            <p role="alert" className="text-label text-destructive">
              Nothing changed: {model.refused}
            </p>
          )}
          {failure !== null && (
            <p className="text-label text-muted-foreground">
              Couldn’t reach Cloud: {failure}. Trying again.
            </p>
          )}
          {newer.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-label text-muted-foreground">
                New: {newer.join(', ')}
              </p>
              <Button size="sm" onClick={() => send({ _tag: 'UpdateAsked' })}>
                Update
              </Button>
            </div>
          )}
          {isLoading({ data }) ? (
            <LoadingCard />
          ) : cards.length === 0 ? (
            <Empty>
              <EmptyTitle>No Apps yet</EmptyTitle>
              <EmptyDescription>
                Apps Connect can run show here, each with a switch for every
                Computer.
              </EmptyDescription>
            </Empty>
          ) : (
            cards.map((card) => <Card key={card.id} card={card} send={send} />)
          )}
        </div>
      </Stack>
    </div>
  );
}
