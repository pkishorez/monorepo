import { BookmarkIcon, SearchXIcon } from 'lucide-react';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Sidebar, SidebarPanel } from '@kestack/web-platform/ui/blocks/sidebar';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  allOf,
  type BookmarksShape,
  canSaveOf,
  heardOf,
  isNarrowedOf,
  isPending,
  knownTagsOf,
  listedOf,
  type Place,
  pickedOf,
  shownOf,
  switchesOf,
  taggingOf,
  unreadOf,
  whyNotSaveOf,
} from '../logic/shared/index.ts';
import { Computers } from './computers.tsx';
import { Finder } from './finder.tsx';
import { Row } from './row.tsx';
import { Saver } from './saver.tsx';
import { Tags } from './tags.tsx';
import { Title } from './title.tsx';

type BodyProps = ViewPropsOf<typeof BookmarksShape>;

function Loading() {
  return (
    <div aria-busy className="flex flex-col">
      {[0.62, 0.44, 0.7].map((width) => (
        <div key={width} className="flex items-center gap-3 py-4 pl-5">
          <Skeleton className="size-9 shrink-0 rounded-[10px]" />
          <Skeleton
            className="h-4 rounded-full"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function Banner({ picked }: { readonly picked: Place | null }) {
  if (picked === null || picked.reachable) return null;
  return (
    <StaleBanner>
      Can’t reach {picked.computer}. These links are the last this device saved,
      and read-only.
    </StaleBanner>
  );
}

function Nothing({
  picked,
  narrowed,
}: {
  readonly picked: Place | null;
  readonly narrowed: boolean;
}) {
  const Icon = narrowed ? SearchXIcon : BookmarkIcon;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 py-16 text-center">
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">
        {narrowed ? 'No links match' : 'No links yet'}
      </p>
      <p className="max-w-72 text-body text-pretty text-muted-foreground">
        {narrowed
          ? 'Try other words, or show them all.'
          : picked === null || !picked.reachable
            ? 'Each link is kept on the Computer you save it to.'
            : `Paste one above. It’s kept on ${picked.computer}.`}
      </p>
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
  if (!heardOf(self) || isPending(self)) return <Loading />;
  const shown = shownOf(self);
  if (shown.length === 0)
    return <Nothing picked={picked} narrowed={isNarrowedOf(self)} />;
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <ul aria-label="Bookmarks" className="-mx-2 flex flex-col">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((bookmark) => (
              <Row
                key={bookmark.id}
                bookmark={bookmark}
                returned={model.returned}
                onOpen={() => send({ _tag: 'Opened', id: bookmark.id })}
                onRead={(read) =>
                  send({ _tag: 'ReadSet', id: bookmark.id, read })
                }
                onTags={() => send({ _tag: 'TagsOpened', id: bookmark.id })}
                onTag={(tag) => send({ _tag: 'TagPicked', tag })}
                onVideo={() => send({ _tag: 'SentToVideo', id: bookmark.id })}
                onRemove={() => send({ _tag: 'Removed', id: bookmark.id })}
              />
            ))}
          </AnimatePresence>
        </ul>
      </LayoutGroup>
    </MotionConfig>
  );
}

const subtitleOf = (self: BodyProps) => {
  if (!heardOf(self) || isPending(self) || allOf(self).length === 0)
    return undefined;
  const unread = unreadOf(self);
  return (
    <span className="tabular-nums">
      {unread > 0 ? `${unread} unread` : 'All read'}
    </span>
  );
};

function Problem({
  self,
  picked,
}: {
  readonly self: BodyProps;
  readonly picked: Place | null;
}) {
  const why = picked !== null && !picked.reachable ? null : whyNotSaveOf(self);
  const text = self.model.problem ?? why;
  if (text === null) return null;
  return (
    <p
      role={self.model.problem === null ? undefined : 'alert'}
      className={`px-4 text-center text-caption text-pretty ${self.model.problem === null ? 'text-muted-foreground' : 'text-(--failed-foreground,var(--destructive))'}`}
    >
      {text}
    </p>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const picked = pickedOf(self);
  const switches = switchesOf(self);
  const page = (
    <PageShell
      title={
        switches && picked !== null ? <Title picked={picked} /> : 'Bookmarks'
      }
      subtitle={subtitleOf(self)}
    >
      <div className="flex flex-col gap-4 pb-4">
        <Banner picked={picked} />
        <Saver
          draft={model.draft}
          saving={model.saving}
          picked={picked}
          canSave={canSaveOf(self)}
          onDraft={(url) => send({ _tag: 'Drafted', url })}
          onSave={() => send({ _tag: 'SaveAsked' })}
        />
        <Problem self={self} picked={picked} />
        {allOf(self).length > 0 && (
          <Finder
            query={model.query}
            filter={model.filter}
            tag={model.tag}
            onSearch={(text) => send({ _tag: 'Searched', text })}
            onFilter={(filter) => send({ _tag: 'Filtered', filter })}
            onTag={(tag) => send({ _tag: 'TagPicked', tag })}
          />
        )}
      </div>
      <Content key={picked?.key ?? ''} self={self} picked={picked} />
      <Tags
        bookmark={taggingOf(self)}
        draft={model.tagsDraft}
        known={knownTagsOf(self)}
        onDraft={(text) => send({ _tag: 'TagsDrafted', text })}
        onSave={() => send({ _tag: 'TagsSaved' })}
        onClose={() => send({ _tag: 'TagsClosed' })}
      />
    </PageShell>
  );
  if (!switches) return <GestureProvider>{page}</GestureProvider>;
  return (
    <GestureProvider>
      <GestureZone className="flex h-full min-h-0">
        <Sidebar>
          <SidebarPanel
            aria-label="Computers"
            className="md:w-64 md:shrink-0 md:border-r md:border-border"
          >
            <Computers
              places={listedOf(self)}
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
