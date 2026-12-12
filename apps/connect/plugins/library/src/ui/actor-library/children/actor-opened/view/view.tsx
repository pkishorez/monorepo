import { ScissorsIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Notes, Version } from '../../../../../actions.ts';
import { isShort, isWritable } from '../../../logic/shared/index.ts';
import { workOf } from '../../../view/shared/index.ts';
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
    <div className="flex flex-col items-start gap-3 py-4">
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
  const { item } = self.props;
  const notes = self.data.read.value?.notes ?? null;
  const canPlay = playingOf(self) !== null;
  if (!hasNotes(item))
    return item.state === 'ready' ? <OnlyTheVideo self={self} /> : null;
  if (notes === null || !isReadable(notes))
    return (
      <div className="py-4">
        {workOf(item) !== null ? (
          <Quiet>
            You can leave this page. It carries on at {item.computerName}.
          </Quiet>
        ) : notes === null ? (
          <Absent self={self} what="summary and transcript" />
        ) : null}
      </div>
    );
  if (self.model.cutting)
    return <WhatWasCut self={self} player={player} cuts={notes.cuts} />;
  return (
    <Sections
      self={self}
      tabs={tabsOf(self)}
      beside={<Versions self={self} version={version} player={player} />}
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
            follows={tabOf(self) === 'transcript'}
            onSeek={canPlay ? player.seek : null}
          />
        ),
      }}
    />
  );
}

function Video({ self }: { readonly self: Self }) {
  const { item } = self.props;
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
  return (
    <div className="flex min-h-0 flex-1 flex-col @4xl/page:flex-row @4xl/page:gap-8 @4xl/page:pt-3">
      <div className="flex shrink-0 flex-col gap-2 @4xl/page:w-[60%]">
        <Screen self={self} player={player} />
        <Status self={self} />
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col @4xl/page:-mt-3">
        <Under self={self} player={player} version={version} />
      </div>
    </div>
  );
}

export function Body(self: Self) {
  return self.props.item.kind === 'video' ? (
    <Video self={self} />
  ) : (
    <Article self={self} />
  );
}
