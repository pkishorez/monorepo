import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { ComputersShape } from '../shape.ts';
import {
  failureMessage,
  isEmpty,
  isLoading,
  computerRows,
} from '../shared/index.ts';
import type { Row } from '../shared/index.ts';

function AwayRow({
  name,
  why,
}: {
  readonly name: string;
  readonly why: string;
}) {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>{name}</ListTitle>
          <ListCaption>{why}</ListCaption>
        </ListText>
      </div>
    </ListItem>
  );
}

function LoadingRow() {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <Skeleton className="my-0.5 h-4 w-32" />
          <Skeleton className="my-0.5 h-3.5 w-48" />
        </ListText>
      </div>
    </ListItem>
  );
}

type Send = ViewPropsOf<typeof ComputersShape>['send'];

function Actions({
  row: { computerId, name, state },
  send,
}: {
  readonly row: Row;
  readonly send: Send;
}) {
  if (state !== 'Stopped')
    return (
      <Button
        variant="quiet"
        size="sm"
        aria-label={`Stop ${name}`}
        onClick={() => send({ _tag: 'StopAsked', computerId })}
      >
        Stop
      </Button>
    );
  return (
    <>
      <Button
        variant="quiet"
        size="sm"
        aria-label={`Remove ${name}`}
        onClick={() => send({ _tag: 'RemoveAsked', computerId })}
      >
        Remove
      </Button>
      <Button
        size="sm"
        aria-label={`Start ${name}`}
        onClick={() => send({ _tag: 'StartAsked', computerId })}
      >
        Start
      </Button>
    </>
  );
}

export function Body({
  root,
  model,
  data,
  send,
  online,
}: ViewPropsOf<typeof ComputersShape> & {
  readonly online: Readonly<Record<string, ReactNode>>;
}) {
  const rows = computerRows({ data });
  const failure = failureMessage({ data });
  if (isEmpty({ data }))
    return (
      <Empty {...root}>
        <EmptyTitle>No Computers yet</EmptyTitle>
        <EmptyDescription>
          Run npx @kestack/connect on a Computer, and sign in there.
        </EmptyDescription>
      </Empty>
    );
  return (
    <div {...root}>
      <ListSection title="Computers">
        {failure !== null && (
          <p className="text-label text-muted-foreground">
            Couldn’t reach Cloud: {failure}. Trying again.
          </p>
        )}
        {model.refused !== null && (
          <p role="alert" className="text-label text-destructive">
            Nothing changed: {model.refused}
          </p>
        )}
        <List aria-label="Computers">
          {isLoading({ data }) ? (
            <LoadingRow />
          ) : (
            rows.map((row) => (
              <Fragment key={row.computerId}>
                {row.state === 'Online' ? (
                  (online[row.computerId] ?? null)
                ) : (
                  <AwayRow name={row.name} why={row.away} />
                )}
                <ListItem divider="none">
                  <div className="flex justify-end gap-2 px-(--gutter) pb-2">
                    <Actions row={row} send={send} />
                  </div>
                </ListItem>
              </Fragment>
            ))
          )}
        </List>
      </ListSection>
    </div>
  );
}
