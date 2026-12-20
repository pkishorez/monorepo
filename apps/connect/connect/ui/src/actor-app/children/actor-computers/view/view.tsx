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

const rowOf = (row: Row, online: Readonly<Record<string, ReactNode>>) =>
  row.away === null ? (
    (online[row.computerId] ?? null)
  ) : (
    <AwayRow key={row.computerId} name={row.name} why={row.away} />
  );

export function Body({
  root,
  data,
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
        <List aria-label="Computers">
          {isLoading({ data }) ? (
            <LoadingRow />
          ) : (
            rows.map((row) => rowOf(row, online))
          )}
        </List>
      </ListSection>
    </div>
  );
}
