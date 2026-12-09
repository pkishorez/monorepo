import { ListChecksIcon } from 'lucide-react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Sidebar, SidebarPanel } from '@kestack/web-platform/ui/blocks/sidebar';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canAddOf,
  doneOf,
  groupsOf,
  heardOf,
  isPending,
  onlineOf,
  openOf,
  type Place,
  pickedOf,
  savedAtOf,
  type Shown,
  switchesOf,
  type TodoListShape,
  whyNotAddOf,
} from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Instances } from './instances.tsx';
import { Row } from './row.tsx';
import { Title } from './title.tsx';

type BodyProps = ViewPropsOf<typeof TodoListShape>;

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

function Banner({
  self,
  picked,
}: {
  readonly self: BodyProps;
  readonly picked: Place | null;
}) {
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
  if (picked === null || picked.reachable) return null;
  return (
    <StaleBanner className="mb-2">
      Can’t reach {picked.computer}. These to-dos are the last this device
      saved, and read-only.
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
    <List
      aria-label="To-dos"
      className="mx-0 overflow-hidden rounded-2xl border-(length:--hairline) border-border bg-card py-1 [--gutter:1rem] @3xl/page:mx-0 @3xl/page:[--gutter:1rem]"
    >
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

function Left({
  picked,
  left,
  switches,
}: {
  readonly picked: Place | null;
  readonly left: number;
  readonly switches: boolean;
}) {
  return (
    <span className="tabular-nums">
      {picked !== null && switches && (
        <>
          {picked.computer}
          <span aria-hidden> · </span>
        </>
      )}
      {left} left
    </span>
  );
}

function Content({
  self,
  picked,
}: {
  readonly self: BodyProps;
  readonly picked: Place | null;
}) {
  const open = openOf(self);
  const done = doneOf(self);
  if (!heardOf(self) || isPending(self)) return <Loading />;
  if (open.length === 0 && done.length === 0)
    return (
      <Empty className="flex-1">
        <EmptyIcon>
          <ListChecksIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>Nothing to do</EmptyTitle>
        <EmptyDescription>
          {picked === null
            ? 'Each to-do is kept on the Computer you add it to.'
            : `To-dos added here are kept on ${picked.computer}.`}
        </EmptyDescription>
      </Empty>
    );
  return (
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
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const picked = pickedOf(self);
  const switches = switchesOf(self);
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
  const page = (
    <Page
      title={switches && picked !== null ? <Title picked={picked} /> : 'Todos'}
      subtitle={
        heardOf(self) ? (
          <Left
            picked={picked}
            left={openOf(self).length}
            switches={switches}
          />
        ) : undefined
      }
      dock={
        <Composer
          draft={model.draft}
          adding={model.adding}
          picked={picked}
          reason={reason}
          canAdd={canAddOf(self)}
          onDraft={(title) => send({ _tag: 'Drafted', title })}
          onAdd={() => send({ _tag: 'AddAsked' })}
        />
      }
    >
      <Banner self={self} picked={picked} />
      <Content self={self} picked={picked} />
    </Page>
  );
  if (!switches) return page;
  return (
    <GestureProvider>
      <GestureZone className="flex h-full min-h-0">
        <Sidebar>
          <SidebarPanel
            aria-label="Instances"
            className="md:w-64 md:shrink-0 md:border-r md:border-border"
          >
            <Instances
              groups={groupsOf(self)}
              picked={picked?.key ?? null}
              onPick={(place) => send({ _tag: 'Picked', place })}
            />
          </SidebarPanel>
          <div className="min-w-0 flex-1">{page}</div>
        </Sidebar>
      </GestureZone>
    </GestureProvider>
  );
}
