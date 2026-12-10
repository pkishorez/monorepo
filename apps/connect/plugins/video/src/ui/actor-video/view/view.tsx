import { ClapperboardIcon } from 'lucide-react';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  ComputerSwitcher,
  ComputerTitle,
  PageShell,
} from '@kestack/connect-plugin/ui';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  addingOf,
  allOf,
  canSaveOf,
  countOf,
  heardOf,
  isPending,
  listedOf,
  type Place,
  pickedOf,
  playingOf,
  srcOf,
  summaryOf,
  switchesOf,
  transcriptOf,
  versionOf,
  watchingOf,
  type VideoShape,
  whyNotSaveOf,
} from '../logic/shared/index.ts';
import { Adder } from './adder.tsx';
import { Card } from './card.tsx';
import { Saver } from './saver.tsx';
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

function Banner({ picked }: { readonly picked: Place | null }) {
  if (picked === null || picked.reachable) return null;
  return (
    <StaleBanner>
      Can’t reach {picked.computer}. These videos are the last this device saw;
      the ones kept on this device still play.
    </StaleBanner>
  );
}

function Nothing({ picked }: { readonly picked: Place | null }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 py-16 text-center">
      <ClapperboardIcon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">No videos yet</p>
      <p className="max-w-72 text-body text-pretty text-muted-foreground">
        {picked === null || !picked.reachable
          ? 'Each video downloads on the Computer you save it to.'
          : `Paste a link above. It downloads on ${picked.computer}.`}
      </p>
    </div>
  );
}

function Content({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  if (!heardOf(self) || isPending(self)) return <Loading />;
  const shown = allOf(self);
  if (shown.length === 0) return <Nothing picked={pickedOf(self)} />;
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <ul aria-label="Videos" className={GRID}>
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((video) => (
              <Card
                key={video.id}
                video={video}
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
  const playing = playingOf(self);
  const version = versionOf(self);
  const count = heardOf(self) && !isPending(self) ? countOf(self) : null;
  const page = (
    <PageShell
      title={
        switches && picked !== null ? (
          <ComputerTitle computer={picked.computer} />
        ) : (
          'Video'
        )
      }
      subtitle={
        count === null ? undefined : (
          <span className="tabular-nums">{count}</span>
        )
      }
    >
      <div className="flex flex-col gap-4 pb-5">
        <Banner picked={picked} />
        <Saver
          draft={model.draft}
          picked={picked}
          canSave={canSaveOf(self)}
          onDraft={(url) => send({ _tag: 'Drafted', url })}
          onSave={() => send({ _tag: 'SaveAsked' })}
        />
        <Problem self={self} picked={picked} />
      </div>
      <Content key={picked?.key ?? ''} self={self} />
      <Watching
        video={playing}
        src={srcOf(self)}
        version={version}
        choice={model.choice}
        problem={model.problem}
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
        onPick={(place) => send({ _tag: 'Picked', place })}
        onSave={() => send({ _tag: 'AddConfirmed' })}
        onDismiss={() => send({ _tag: 'AddDismissed' })}
      />
    </PageShell>
  );
  return (
    <ComputerSwitcher
      title="Video"
      counted="downloading"
      computers={listedOf(self)}
      picked={picked?.key ?? null}
      onPick={(place) => send({ _tag: 'Picked', place })}
    >
      {page}
    </ComputerSwitcher>
  );
}
