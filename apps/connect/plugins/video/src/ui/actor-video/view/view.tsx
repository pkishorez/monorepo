import { ClapperboardIcon } from 'lucide-react';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  addingOf,
  allOf,
  canSaveOf,
  isPending,
  playingOf,
  srcOf,
  summaryOf,
  transcriptOf,
  unsavedLinksOf,
  versionOf,
  watchingOf,
  type VideoShape,
} from '../logic/shared/index.ts';
import { Adder } from './adder.tsx';
import { Card } from './card.tsx';
import { Saver } from './saver.tsx';
import { UnsavedCard } from './unsaved-card.tsx';
import { Watching } from './watching.tsx';

type BodyProps = ViewPropsOf<typeof VideoShape>;

const GRID = 'grid grid-cols-1 gap-x-4 gap-y-6 @lg/page:grid-cols-2';

function Loading() {
  return (
    <div aria-busy className={GRID}>
      {[0.7, 0.5].map((width) => (
        <div key={width} className="flex flex-col gap-2.5">
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton
            className="h-4 rounded-full"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function Nothing({ computer }: BodyProps['props']) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 pb-16 text-center">
      <ClapperboardIcon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">No videos yet</p>
      {computer.reachable && (
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          Paste a link above. It downloads on {computer.name}.
        </p>
      )}
    </div>
  );
}

function Content({ self }: { readonly self: BodyProps }) {
  const { props, send } = self;
  const online = props.computer.reachable;
  if (isPending(self)) return <Loading />;
  const shown = allOf(self);
  const unsaved = unsavedLinksOf(self);
  if (shown.length === 0 && unsaved.length === 0) return <Nothing {...props} />;
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <ul aria-label="Videos" className={GRID}>
          <AnimatePresence initial={false} mode="popLayout">
            {unsaved.map((link) => (
              <UnsavedCard
                key={`unsaved:${link.change.url}`}
                link={link}
                online={online}
                onRetry={() =>
                  send({ _tag: 'ChangeRetried', change: link.change })
                }
                onDrop={() => send({ _tag: 'Dropped', change: link.change })}
              />
            ))}
            {shown.map((video) => (
              <Card
                key={video.id}
                video={video}
                online={online}
                onChangeRetried={() => {
                  if (video.unsaved !== null)
                    send({
                      _tag: 'ChangeRetried',
                      change: video.unsaved.change,
                    });
                }}
                onPlay={() => send({ _tag: 'Played', id: video.id })}
                onKeep={() => send({ _tag: 'KeepAsked', id: video.id })}
                onForget={() => send({ _tag: 'CopyRemoved', id: video.id })}
                onKeepTrimmed={() =>
                  send({ _tag: 'KeepTrimmedAsked', id: video.id })
                }
                onForgetTrimmed={() =>
                  send({ _tag: 'TrimmedCopyRemoved', id: video.id })
                }
                onRetry={() => send({ _tag: 'RetryAsked', id: video.id })}
                onRemove={() => send({ _tag: 'Removed', id: video.id })}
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
  const playing = playingOf(self);
  const version = versionOf(self);
  return (
    <PageShell>
      <div className="pb-5">
        <Saver
          draft={model.draft}
          computer={props.computer}
          canSave={canSaveOf(self)}
          onDraft={(url) => send({ _tag: 'Drafted', url })}
          onSave={() => send({ _tag: 'SaveAsked' })}
        />
      </div>
      <Content key={props.computer.id} self={self} />
      <Watching
        video={playing}
        src={srcOf(self)}
        version={version}
        choice={model.choice}
        online={props.computer.reachable}
        watching={watchingOf(self)}
        pane={model.pane}
        transcript={transcriptOf(self)}
        summary={summaryOf(self)}
        onClose={() => send({ _tag: 'PlayerClosed' })}
        onVersion={(next) => send({ _tag: 'VersionPicked', version: next })}
        onWatch={() => send({ _tag: 'WatchOpened' })}
        onUnwatch={() => send({ _tag: 'WatchClosed' })}
        onPane={(pane) => send({ _tag: 'PanePicked', pane })}
        onChoice={(choice) => send({ _tag: 'ChoicePicked', choice })}
        onTrim={() =>
          playing !== null &&
          send({ _tag: 'TrimAsked', id: playing.id, choice: model.choice })
        }
        onCancel={() =>
          playing !== null && send({ _tag: 'TrimCancelled', id: playing.id })
        }
        onKeep={() =>
          playing !== null &&
          send({
            _tag: version === 'trimmed' ? 'KeepTrimmedAsked' : 'KeepAsked',
            id: playing.id,
          })
        }
        onChangeRetried={() => {
          if (playing !== null && playing.unsaved !== null)
            send({ _tag: 'ChangeRetried', change: playing.unsaved.change });
        }}
        onForget={() =>
          playing !== null &&
          send({
            _tag: version === 'trimmed' ? 'TrimmedCopyRemoved' : 'CopyRemoved',
            id: playing.id,
          })
        }
      />
      <Adder
        adding={addingOf(self)}
        onDraft={(url) => send({ _tag: 'AddDrafted', url })}
        onPick={(computer) => send({ _tag: 'AddPicked', computer })}
        onSave={() => send({ _tag: 'AddConfirmed' })}
        onDismiss={() => send({ _tag: 'AddDismissed' })}
      />
    </PageShell>
  );
}
