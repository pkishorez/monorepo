import { CheckIcon, CircleDashedIcon } from 'lucide-react';
import { LayoutGroup, MotionConfig } from 'motion/react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Sidebar, SidebarPanel } from '@kestack/web-platform/ui/blocks/sidebar';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canAddOf,
  doneOf,
  groupsOf,
  heardOf,
  instanceShownOf,
  isPending,
  onlineOf,
  openOf,
  type Place,
  pickedOf,
  savedAtOf,
  switchesOf,
  type TodoListShape,
  whyNotAddOf,
} from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Done } from './done.tsx';
import { Instances } from './instances.tsx';
import { Title } from './title.tsx';
import { Todos } from './todos.tsx';

type BodyProps = ViewPropsOf<typeof TodoListShape>;

function Loading() {
  return (
    <div aria-busy className="flex flex-col">
      {[0.62, 0.44, 0.7].map((width) => (
        <div key={width} className="flex items-center gap-3.5 py-4">
          <Skeleton className="size-[22px] shrink-0 rounded-full" />
          <Skeleton
            className="h-4 rounded-full"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}

const bannerOf = (self: BodyProps, picked: Place | null) =>
  !onlineOf(self) || (picked !== null && !picked.reachable);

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
      <StaleBanner className="mb-5">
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
    <StaleBanner className="mb-5">
      Can’t reach {picked.computer}. These to-dos are the last this device
      saved, and read-only.
    </StaleBanner>
  );
}

function Nothing({ picked }: { readonly picked: Place | null }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 pb-16 text-center">
      <CircleDashedIcon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">Nothing to do</p>
      {(picked === null || picked.reachable) && (
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          {picked === null
            ? 'Each to-do is kept on the Computer you add it to.'
            : `Add one below. It’s kept on ${picked.computer}.`}
        </p>
      )}
    </div>
  );
}

function Content({
  self,
  picked,
}: {
  readonly self: BodyProps;
  readonly picked: Place | null;
}) {
  const { model, send } = self;
  const open = openOf(self);
  const done = doneOf(self);
  if (!heardOf(self) || isPending(self)) return <Loading />;
  if (open.length === 0 && done.length === 0)
    return <Nothing picked={picked} />;
  const lists = {
    returned: model.returned,
    onMark: (id: string, isDone: boolean) =>
      send({ _tag: 'Marked', id, done: isDone }),
    onRemove: (id: string) => send({ _tag: 'Removed', id }),
  };
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        {open.length > 0 ? (
          <Todos {...lists} label="To-dos" todos={open} />
        ) : (
          <p className="flex items-center gap-2.5 py-3.5 text-body text-muted-foreground">
            <CheckIcon aria-hidden className="size-5" strokeWidth={2} />
            All done
          </p>
        )}
        {done.length > 0 && (
          <Done count={done.length}>
            <Todos {...lists} label="Done" todos={done} />
          </Done>
        )}
      </LayoutGroup>
    </MotionConfig>
  );
}

const countOf = (self: BodyProps) => {
  const left = openOf(self).length;
  if (left > 0) return `${left} to do`;
  return doneOf(self).length > 0 ? 'All done' : null;
};

const subtitleOf = (self: BodyProps) => {
  if (!heardOf(self) || isPending(self)) return undefined;
  const parts = [instanceShownOf(self), countOf(self)].filter(
    (part) => part !== null,
  );
  return parts.length === 0 ? undefined : (
    <span className="tabular-nums">{parts.join(' · ')}</span>
  );
};

export function Body(self: BodyProps) {
  const { model, send } = self;
  const picked = pickedOf(self);
  const switches = switchesOf(self);
  const why = bannerOf(self, picked) ? null : whyNotAddOf(self);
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
    <PageShell
      title={switches && picked !== null ? <Title picked={picked} /> : 'Todos'}
      subtitle={subtitleOf(self)}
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
      <Content key={picked?.key ?? ''} self={self} picked={picked} />
    </PageShell>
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
