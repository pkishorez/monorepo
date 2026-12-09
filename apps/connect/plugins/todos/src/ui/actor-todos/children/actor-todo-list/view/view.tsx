import { ListChecksIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  awayOf,
  canAddOf,
  computerCountOf,
  doneOf,
  heardOf,
  isPending,
  onlineOf,
  openOf,
  savedAtOf,
  type Shown,
  targetOf,
  targetsOf,
  type TodoListShape,
  whyNotAddOf,
} from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof TodoListShape>;

const listed = (names: ReadonlyArray<string>) =>
  names.length === 1
    ? names[0]!
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-4 pt-3">
      {[0.6, 0.45, 0.7].map((width) => (
        <Skeleton
          key={width}
          className="h-5"
          style={{ width: `${width * 100}%` }}
        />
      ))}
    </div>
  );
}

function Banner(self: BodyProps) {
  if (!onlineOf(self)) {
    const at = savedAtOf(self);
    return (
      <StaleBanner className="mb-2">
        You’re offline. Showing what this device saved
        {at !== null && (
          <>
            {' '}
            <b>
              <Freshness at={at} />
            </b>
          </>
        )}
        .
      </StaleBanner>
    );
  }
  const away = awayOf(self);
  if (away.length === 0) return null;
  return (
    <StaleBanner className="mb-2">
      Can’t reach {listed(away)}. {away.length === 1 ? 'Its' : 'Their'} to-dos
      are the last this device saved, and read-only.
    </StaleBanner>
  );
}

function Todos({
  self,
  todos,
}: {
  readonly self: BodyProps;
  readonly todos: ReadonlyArray<Shown>;
}) {
  const { model, send } = self;
  return (
    <List aria-label="To-dos">
      {todos.map((todo) => (
        <Row
          key={`${todo.id}-${model.returned}`}
          todo={todo}
          returned={model.returned}
          onMark={(done) => send({ _tag: 'Marked', id: todo.id, done })}
          onRemove={() => send({ _tag: 'Removed', id: todo.id })}
        />
      ))}
    </List>
  );
}

const subtitleOf = (self: BodyProps, left: number) => {
  if (!heardOf(self)) return undefined;
  const computers = computerCountOf(self);
  return (
    <span className="tabular-nums">
      {left} left
      {computers > 1 && (
        <>
          <span aria-hidden> · </span>
          {computers} Computers
        </>
      )}
    </span>
  );
};

export function Body(self: BodyProps) {
  const { model, send } = self;
  const open = openOf(self);
  const done = doneOf(self);
  const target = targetOf(self);
  const why = whyNotAddOf(self);
  const reason =
    model.problem !== null ? (
      <span
        role="alert"
        className="text-(--failed-foreground,var(--destructive))"
      >
        {model.problem}
      </span>
    ) : (
      why
    );
  return (
    <Page
      title="Todos"
      subtitle={subtitleOf(self, open.length)}
      dock={
        <Composer
          draft={model.draft}
          adding={model.adding}
          targets={targetsOf(self)}
          target={target}
          reason={reason}
          canAdd={canAddOf(self)}
          onDraft={(title) => send({ _tag: 'Drafted', title })}
          onTarget={(place) => send({ _tag: 'Targeted', place })}
          onAdd={() => send({ _tag: 'AddAsked' })}
        />
      }
    >
      <Banner {...self} />
      {!heardOf(self) || isPending(self) ? (
        <Loading />
      ) : open.length === 0 && done.length === 0 ? (
        <Empty className="flex-1">
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>Nothing to do</EmptyTitle>
          <EmptyDescription>
            Each to-do is kept on the Computer you add it to, and shows here
            from every one of them.
          </EmptyDescription>
        </Empty>
      ) : (
        <>
          {open.length > 0 ? (
            <Todos self={self} todos={open} />
          ) : (
            <p className="py-6 text-body text-muted-foreground">All done.</p>
          )}
          {done.length > 0 && (
            <ListSection title="Done">
              <Todos self={self} todos={done} />
            </ListSection>
          )}
        </>
      )}
    </Page>
  );
}
