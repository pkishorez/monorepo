import { CheckIcon, ListPlusIcon, ScissorsIcon } from 'lucide-react';
import { Watch } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Notes, Version } from '../../../../../actions.ts';
import {
  type Ask,
  isShort,
  isWritable,
  whereIs,
} from '../../../logic/shared/index.ts';
import { ItemMenu, Trouble, workOf } from '../../../view/shared/index.ts';
import { hasNotes, playingOf, tabOf, tabsOf } from '../logic/shared/index.ts';
import { Absent, Quiet } from './absent.tsx';
import { Article } from './article.tsx';
import { WhatWasCut } from './cuts.tsx';
import type { Self } from './props.ts';
import { Screen } from './screen.tsx';
import { Sections } from './sections.tsx';
import { Status } from './status.tsx';
import { Summary } from './summary.tsx';
import { Transcript } from './transcript.tsx';
import { type Player, usePlayer } from './use-player.ts';
import { Versions } from './versions.tsx';

const isReadable = ({ summary, original, trimmed }: Notes) =>
  summary.ready || original.ready || trimmed.ready;

function OnlyTheVideo({ self }: { readonly self: Self }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Quiet>Only the video is kept, as it is.</Quiet>
      <Button
        variant="secondary"
        disabled={!isWritable(self.props.item)}
        onClick={() => self.send({ _tag: 'WantAsked', want: 'ready' })}
      >
        <ScissorsIcon aria-hidden /> Trim and sum up
      </Button>
    </div>
  );
}

function Under({
  self,
  player,
  version,
}: {
  readonly self: Self;
  readonly player: Player;
  readonly version: Version;
}) {
  const { item, minimized } = self.props;
  const notes = self.data.read.value?.notes ?? null;
  const canPlay = playingOf(self) !== null;
  if (!hasNotes(item))
    return item.state === 'ready' ? <OnlyTheVideo self={self} /> : null;
  if (notes === null || !isReadable(notes))
    return workOf(item) !== null ? (
      <Quiet>
        You can leave this video. It carries on at {item.computerName}.
      </Quiet>
    ) : notes === null ? (
      <Absent self={self} what="summary and transcript" />
    ) : null;
  if (self.model.cutting)
    return <WhatWasCut self={self} player={player} cuts={notes.cuts} />;
  return (
    <Sections
      self={self}
      tabs={tabsOf(self)}
      panels={{
        summary: (
          <Summary
            summary={
              item.edit?.missing == null
                ? notes.summary
                : { ...notes.summary, why: 'There is no summary yet.' }
            }
            version={version}
            onSeek={canPlay ? player.seek : null}
          />
        ),
        transcript: (
          <Transcript
            key={version}
            transcript={version === 'trimmed' ? notes.trimmed : notes.original}
            version={version}
            cuts={item.want === 'ready' ? notes.cuts.cuts : []}
            time={player.time}
            follows={!minimized && tabOf(self) === 'transcript'}
            onSeek={canPlay ? player.seek : null}
          />
        ),
      }}
    />
  );
}

function Actions({
  self,
  player,
  version,
  onAsk,
}: {
  readonly self: Self;
  readonly player: Player;
  readonly version: Version;
  readonly onAsk: (ask: Ask) => void;
}) {
  const { item } = self.props;
  const locked = !isWritable(item);
  return (
    <div className="flex items-center gap-2">
      {item.next ? (
        <Button
          size="sm"
          disabled={locked}
          onClick={() => onAsk({ _tag: 'Finished' })}
        >
          <CheckIcon aria-hidden /> Done
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={locked}
          onClick={() => onAsk({ _tag: 'NextPicked' })}
        >
          <ListPlusIcon aria-hidden /> Put in Up next
        </Button>
      )}
      <Versions self={self} version={version} player={player} />
      <span className="ml-auto -mr-2">
        <ItemMenu item={item} onAsk={onAsk} />
      </span>
    </div>
  );
}

function Video({ self }: { readonly self: Self }) {
  const { item, minimized } = self.props;
  const version =
    playingOf(self)?.version ?? (isShort(item) ? 'trimmed' : 'original');
  const player = usePlayer({
    item,
    version,
    cuts: self.data.read.value?.notes?.cuts.cuts ?? [],
    onVersion: (next) => self.send({ _tag: 'VersionPicked', version: next }),
    onStarted: () => self.send({ _tag: 'Started', version }),
    onWatched: (watched) => self.send({ _tag: 'Progressed', watched }),
    onEnded: () => self.send({ _tag: 'VideoEnded' }),
  });
  const onAsk = (ask: Ask) => self.send({ _tag: 'Asked', ask });
  return (
    <Watch
      video={<Screen self={self} player={player} />}
      title={item.title}
      line={`${item.source} · ${whereIs(item)}`}
      minimized={minimized}
      onMinimizedChange={(next) =>
        self.send({ _tag: next ? 'Minimized' : 'Expanded' })
      }
      onClose={() => self.send({ _tag: 'Closed' })}
    >
      <div className="flex flex-col gap-4">
        <Status self={self} />
        <Trouble item={item} onAsk={onAsk} />
        <Actions self={self} player={player} version={version} onAsk={onAsk} />
        <Under self={self} player={player} version={version} />
      </div>
    </Watch>
  );
}

export function Body(self: Self) {
  return self.props.item.kind === 'video' ? (
    <Video self={self} />
  ) : (
    <Article self={self} />
  );
}
