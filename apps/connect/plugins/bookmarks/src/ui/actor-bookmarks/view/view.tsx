import { BookmarkIcon, SearchXIcon } from 'lucide-react';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageShell, type Place } from '@kestack/connect-plugin/ui';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  allOf,
  type BookmarksShape,
  canSaveOf,
  isNarrowedOf,
  isPending,
  knownTagsOf,
  shownOf,
  tagOf,
  taggingOf,
  unreadOf,
  unsavedLinksOf,
} from '../logic/shared/index.ts';
import { Finder } from './finder.tsx';
import { Row } from './row.tsx';
import { Saver } from './saver.tsx';
import { Tags } from './tags.tsx';
import { UnsavedRow } from './unsaved-row.tsx';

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

function Nothing({
  computer,
  narrowed,
}: {
  readonly computer: Place;
  readonly narrowed: boolean;
}) {
  const Icon = narrowed ? SearchXIcon : BookmarkIcon;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 pb-16 text-center">
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">
        {narrowed ? 'No links match' : 'No links yet'}
      </p>
      {(narrowed || computer.reachable) && (
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          {narrowed
            ? 'Try other words, or show them all.'
            : `Paste one above. It’s kept on ${computer.name}.`}
        </p>
      )}
    </div>
  );
}

function Content({ self }: { readonly self: BodyProps }) {
  const { model, props, send } = self;
  const online = props.computer.reachable;
  const shown = shownOf(self);
  const unsaved = unsavedLinksOf(self);
  if (isPending(self)) return <Loading />;
  if (shown.length === 0 && unsaved.length === 0)
    return <Nothing computer={props.computer} narrowed={isNarrowedOf(self)} />;
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <ul aria-label="Bookmarks" className="-mx-2 flex flex-col">
          <AnimatePresence initial={false} mode="popLayout">
            {unsaved.map((link) => (
              <UnsavedRow
                key={`unsaved:${link.change.url}`}
                link={link}
                online={online}
                onRetry={() =>
                  send({ _tag: 'RetryAsked', change: link.change })
                }
                onDrop={() => send({ _tag: 'Dropped', change: link.change })}
              />
            ))}
            {shown.map((bookmark) => (
              <Row
                key={bookmark.id}
                bookmark={bookmark}
                noVideo={model.noVideo === bookmark.id}
                online={online}
                onOpen={() => send({ _tag: 'Opened', id: bookmark.id })}
                onRead={(read) =>
                  send({ _tag: 'ReadSet', id: bookmark.id, read })
                }
                onTags={() => send({ _tag: 'TagsOpened', id: bookmark.id })}
                onTag={(tag) => send({ _tag: 'TagPicked', tag })}
                onVideo={() => send({ _tag: 'SentToVideo', id: bookmark.id })}
                onRemove={() => send({ _tag: 'Removed', id: bookmark.id })}
                onRetry={() => {
                  if (bookmark.unsaved !== null)
                    send({ _tag: 'RetryAsked', change: bookmark.unsaved });
                }}
              />
            ))}
          </AnimatePresence>
        </ul>
      </LayoutGroup>
    </MotionConfig>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  return (
    <PageShell>
      <div className="flex flex-col gap-4 pb-4">
        <Saver
          draft={model.draft}
          computer={props.computer}
          canSave={canSaveOf(self)}
          onDraft={(url) => send({ _tag: 'Drafted', url })}
          onSave={() => send({ _tag: 'SaveAsked' })}
        />
        {allOf(self).length > 0 && (
          <Finder
            query={model.query}
            filter={model.filter}
            unread={unreadOf(self)}
            tag={tagOf(self)}
            onSearch={(text) => send({ _tag: 'Searched', text })}
            onFilter={(filter) => send({ _tag: 'Filtered', filter })}
            onTag={(tag) => send({ _tag: 'TagPicked', tag })}
          />
        )}
      </div>
      <Content key={props.computer.id} self={self} />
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
}
