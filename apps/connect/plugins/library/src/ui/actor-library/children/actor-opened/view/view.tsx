import { RotateCwIcon, ScissorsIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  List,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { Version } from '../../../../../actions.ts';
import { isShort, isTrimming } from '../../../logic/shared/index.ts';
import {
  clock,
  percent,
  span,
  Waiting,
  workOf,
} from '../../../view/shared/index.ts';
import { playingOf } from '../logic/shared/index.ts';
import { secondsOf } from './cut-times.ts';
import { CutAgain, Cuts } from './cuts.tsx';
import type { Self } from './props.ts';
import { Screen } from './screen.tsx';
import { Summary } from './summary.tsx';
import { Transcript } from './transcript.tsx';
import { type Player, usePlayer } from './use-player.ts';

const cutsOf = (self: Self) => self.data.cuts.value?.cuts ?? [];

function Quiet({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-body text-pretty text-muted-foreground">{children}</p>
  );
}

function Making({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const { edit } = item;
  const work = workOf(item);
  if (item.state !== 'ready')
    return item.state === 'failed' ? null : (
      <Quiet>
        You can leave this page. It carries on at {item.computerName}.
      </Quiet>
    );
  if (isTrimming(item))
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-body text-pretty text-muted-foreground tabular-nums">
          {work?.name ?? 'Making the short version'}
          {work !== null && work.done > 0 && ` ${percent(work.done)}`}
        </p>
        <Button
          variant="ghost"
          size="sm"
          disabled={!item.online}
          onClick={() => self.send({ _tag: 'ShortenStopped' })}
        >
          Stop
        </Button>
      </div>
    );
  const failed = edit?.state === 'failed';
  return (
    <div className="flex flex-col gap-3">
      {failed && (
        <p role="alert" className="text-body text-pretty text-destructive">
          {edit.error ?? 'The short version couldn’t be made.'}
        </p>
      )}
      <Button
        variant="secondary"
        disabled={!item.online}
        onClick={() =>
          self.send({ _tag: 'ShortenAsked', choice: edit?.choice ?? 'normal' })
        }
      >
        {failed ? <RotateCwIcon aria-hidden /> : <ScissorsIcon aria-hidden />}
        {failed ? 'Try again' : 'Shorten and sum up'}
      </Button>
    </div>
  );
}

function SummaryTab({
  self,
  player,
  version,
}: {
  readonly self: Self;
  readonly player: Player;
  readonly version: Version;
}) {
  const { item } = self.props;
  const cuts = cutsOf(self);
  const rows = [
    ['transcript', 'Transcript', null],
    [
      'cuts',
      'What was cut',
      cuts.length === 0 ? null : `${span(secondsOf(cuts))} shorter`,
    ],
  ] as const;
  return (
    <div className="flex flex-col gap-5">
      <Summary
        summary={self.data.summary.value}
        missing={item.edit?.missing ?? null}
        version={version}
        onSeek={player.seek}
      />
      <List>
        {rows.map(([tab, name, detail]) => (
          <ListItem key={tab}>
            <button
              type="button"
              onClick={() => self.send({ _tag: 'TabPicked', tab })}
              className={rowClass()}
            >
              <ListText>
                <ListTitle>{name}</ListTitle>
              </ListText>
              {detail !== null && (
                <span className="text-caption text-muted-foreground tabular-nums">
                  {detail}
                </span>
              )}
              <ListChevron />
            </button>
          </ListItem>
        ))}
      </List>
    </div>
  );
}

function Deeper({
  self,
  player,
  version,
}: {
  readonly self: Self;
  readonly player: Player;
  readonly version: Version;
}) {
  const { item } = self.props;
  const { tab } = self.model;
  const cuts = cutsOf(self);
  const short = item.edit?.length ?? null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lede font-medium">
          {tab === 'cuts' ? 'What was cut' : 'Transcript'}
        </h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => self.send({ _tag: 'TabPicked', tab: 'summary' })}
        >
          Close
        </Button>
      </div>
      <SegmentedControl<Version>
        aria-label="Which video plays"
        value={version}
        onValueChange={(next) => {
          if (next !== null) player.turn(next);
        }}
        className="w-full"
      >
        <SegmentedControlItem value="trimmed">
          Short{short !== null && ` ${clock(short)}`}
        </SegmentedControlItem>
        <SegmentedControlItem value="original">
          Full{item.duration !== null && ` ${clock(item.duration)}`}
        </SegmentedControlItem>
      </SegmentedControl>
      {tab === 'transcript' ? (
        <Transcript
          key={version}
          transcript={self.data.transcript.value}
          version={version}
          cuts={cuts}
          player={player}
        />
      ) : self.data.cuts.value === null ? (
        <Waiting />
      ) : (
        <>
          <Cuts
            cuts={cuts}
            length={item.duration ?? cuts.at(-1)?.end ?? 1}
            onPlay={
              item.online || item.copy?.state === 'kept' ? player.playCut : null
            }
          />
          {item.edit !== null && (
            <CutAgain
              choice={item.edit.choice}
              disabled={!item.online}
              onPick={(choice) => self.send({ _tag: 'ShortenAsked', choice })}
            />
          )}
        </>
      )}
    </div>
  );
}

function Video({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const version =
    playingOf(self)?.version ?? (isShort(item) ? 'trimmed' : 'original');
  const player = usePlayer({
    item,
    version,
    cuts: cutsOf(self),
    onVersion: (next) => self.send({ _tag: 'VersionPicked', version: next }),
    onStarted: () => self.send({ _tag: 'Started', version }),
    onWatched: (watched) => self.send({ _tag: 'Progressed', watched }),
    onEnded: () => self.send({ _tag: 'VideoEnded' }),
  });
  return (
    <>
      <Screen self={self} player={player} />
      {isShort(item) && item.edit?.error != null && (
        <p role="alert" className="pb-4 text-body text-pretty text-destructive">
          It couldn’t be cut again. {item.edit.error}
        </p>
      )}
      {!isShort(item) ? (
        <Making self={self} />
      ) : !item.online ? (
        <Quiet>
          The summary and transcript are on {item.computerName}, which is away.
        </Quiet>
      ) : self.model.tab === 'summary' ? (
        <SummaryTab self={self} player={player} version={version} />
      ) : (
        <Deeper self={self} player={player} version={version} />
      )}
    </>
  );
}

function Bookmark({ self }: { readonly self: Self }) {
  const { item } = self.props;
  return (
    <div className="flex flex-col gap-4">
      {item.picture !== null && (
        <img
          src={item.picture}
          alt=""
          referrerPolicy="no-referrer"
          className="-mx-4 -mt-3 aspect-video w-[calc(100%+2rem)] max-w-none bg-muted object-cover @lg/page:mx-0 @lg/page:w-full @lg/page:rounded-2xl"
        />
      )}
      {item.about !== '' && (
        <p className="text-body text-pretty text-muted-foreground">
          {item.about}
        </p>
      )}
      {item.state === 'failed' ? (
        <div className="flex flex-col items-start gap-3">
          <Quiet>{item.error ?? 'Its page couldn’t be read.'}</Quiet>
          <Button
            variant="secondary"
            disabled={!item.online}
            onClick={() => self.send({ _tag: 'RetryPressed' })}
          >
            <RotateCwIcon aria-hidden /> Try again
          </Button>
        </div>
      ) : item.online ? (
        <Summary
          summary={self.data.summary.value}
          missing={null}
          version="original"
          onSeek={null}
        />
      ) : (
        <Quiet>The summary is on {item.computerName}, which is away.</Quiet>
      )}
    </div>
  );
}

export function Body(self: Self) {
  return self.props.item.kind === 'video' ? (
    <Video self={self} />
  ) : (
    <Bookmark self={self} />
  );
}
