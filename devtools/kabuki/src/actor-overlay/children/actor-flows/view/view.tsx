import {
  ChevronLeftIcon,
  ChevronUpIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  PlusIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  CHANGED,
  beside,
  changed,
  choices,
  flowName,
  flowRows,
  flowSaid,
  hasFlows,
  isBusy,
  isInFlow,
  isListed,
  isOwn,
  isPaused,
  isPlaying,
  isShowingTimeline,
  isStrip,
  partRows,
  runSaid,
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Card } from '../../../view/shared/index.ts';
import { ChangedFlows } from './changed.tsx';
import { Choices } from './choices.tsx';
import { List } from './list.tsx';
import { Player } from './player.tsx';
import { Steps } from './steps.tsx';
import { Scroll } from './scroll.tsx';
import { Watching } from './watching.tsx';
import { Pages } from './pages.tsx';
import type { Page } from './pages.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

function Said({ said }: { readonly said: string | null }) {
  return (
    said !== null && (
      <span
        role="status"
        className="shrink-0 text-caption text-muted-foreground tabular-nums"
      >
        {said}
      </span>
    )
  );
}

function Sound({ model, send }: Self) {
  const { hasSound } = model;
  return (
    <Button
      variant="quiet"
      size="icon"
      aria-label="Sounds"
      aria-pressed={hasSound}
      onClick={() => send({ _tag: 'SoundTurned', isOn: !hasSound })}
    >
      {hasSound ? <Volume2Icon aria-hidden /> : <VolumeXIcon aria-hidden />}
    </Button>
  );
}

function Home(self: Self) {
  const { send } = self;
  const busy = isBusy(self);
  if (!isListed(self))
    return (
      <div className="flex min-h-14 items-center justify-center">
        <Spinner label="Looking for the flows" />
      </div>
    );
  if (!hasFlows(self))
    return (
      <p className="p-4 text-caption text-pretty text-muted-foreground">
        No flows here. Only an app that runs on its fakes has them.
      </p>
    );
  const open = (id: string) => send({ _tag: 'FlowOpened', id });
  const flagged = changed(self);
  return (
    <>
      <div className="flex min-h-14 shrink-0 items-center gap-2 pe-2 ps-4">
        <h2 className="min-w-0 flex-1 text-label">Flows</h2>
        <Said said={runSaid(self)} />
        <Button
          variant="quiet"
          size="sm"
          labels={['Run all', 'Stop']}
          onClick={() =>
            send(busy ? { _tag: 'Stopped' } : { _tag: 'GroupPlayed', id: null })
          }
        >
          {busy ? 'Stop' : 'Run all'}
        </Button>
      </div>
      <Scroll>
        {flagged !== null && (
          <ChangedFlows
            changed={flagged}
            isBusy={busy}
            onFold={(isOpen) => send({ _tag: 'Folded', id: CHANGED, isOpen })}
            onOpen={open}
            onTick={(id, isSeen) => send({ _tag: 'Ticked', id, isSeen })}
          />
        )}
        <List
          rows={flowRows(self)}
          isBusy={busy}
          onOpen={open}
          onFold={(id, isOpen) => send({ _tag: 'Folded', id, isOpen })}
          onRun={(id) => send({ _tag: 'GroupPlayed', id })}
        />
      </Scroll>
      <div className="flex shrink-0 border-t border-border px-4 pt-3 pb-4">
        <Button
          variant="secondary"
          className="flex-1"
          disabled={busy}
          onClick={() => send({ _tag: 'AddingTurned', isAdding: true })}
        >
          <PlusIcon aria-hidden />
          New flow
        </Button>
      </div>
    </>
  );
}

function Top({
  self,
  backTo,
  onBack,
  children,
}: {
  readonly self: Self;
  readonly backTo: string;
  readonly onBack: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex min-h-14 shrink-0 items-center gap-1 px-2 py-2">
      <Button variant="quiet" size="icon" aria-label={backTo} onClick={onBack}>
        <ChevronLeftIcon aria-hidden />
      </Button>
      <h2 className="line-clamp-2 min-w-0 flex-1 text-label">
        {flowName(self)}
      </h2>
      <Said said={flowSaid(self)} />
      <Sound {...self} />
      {children}
    </div>
  );
}

function Controls(self: Self) {
  const { model, send } = self;
  return (
    <Player
      speed={model.speed}
      isPlaying={isPlaying(self)}
      isPaused={isPaused(self)}
      beside={isShowingTimeline(self) ? beside(self) : null}
      onSpeed={(speed) => send({ _tag: 'SpeedPicked', speed })}
      onSeek={(to) => send({ _tag: 'Sought', to })}
      onPlay={() => send({ _tag: 'Played' })}
      onPause={() => send({ _tag: 'Paused' })}
      onResume={() => send({ _tag: 'Resumed' })}
    />
  );
}

function PlayToggle(self: Self) {
  const { model, send } = self;
  if (!isPlaying(self))
    return (
      <Button
        variant="quiet"
        size="icon"
        aria-label="Again"
        onClick={() => send({ _tag: 'Played' })}
      >
        <RotateCcwIcon aria-hidden />
      </Button>
    );
  const paused = isPaused(self);
  return (
    <Button
      variant="quiet"
      size="icon"
      aria-label={paused ? 'Resume' : 'Pause'}
      disabled={model.speed === 'instant'}
      onClick={() => send({ _tag: paused ? 'Resumed' : 'Paused' })}
    >
      {paused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
    </Button>
  );
}

function Opened({
  self,
  onBack,
}: {
  readonly self: Self;
  readonly onBack: () => void;
}) {
  const { model, send } = self;
  const { isAdding, story } = model;
  const next = choices(self);
  return (
    <>
      <Top self={self} backTo="Back to the flows" onBack={onBack} />
      <Scroll>
        {story.length > 0 && (
          <Steps
            rows={partRows(self)}
            onSeek={(to) => send({ _tag: 'Sought', to })}
          />
        )}
        {story.length > 0 && next.length > 0 && (
          <Button
            variant="quiet"
            size="sm"
            className="mx-2 self-start"
            aria-expanded={isAdding}
            onClick={() => send({ _tag: 'AddingTurned', isAdding: !isAdding })}
          >
            {isAdding ? (
              <ChevronUpIcon aria-hidden />
            ) : (
              <PlusIcon aria-hidden />
            )}
            Add step
          </Button>
        )}
        {isAdding && (
          <Choices
            groups={next}
            onFold={(id, isOpen) => send({ _tag: 'Folded', id, isOpen })}
            onPick={(id) => send({ _tag: 'Added', id })}
          />
        )}
      </Scroll>
      {story.length > 0 && (
        <div className="shrink-0 border-t border-border">
          <Controls {...self} />
        </div>
      )}
    </>
  );
}

export function Body(self: Self) {
  const { model, props, send } = self;
  const strip = isStrip(self);
  const own = isOwn(self);
  const backTo = own ? 'Back to the steps' : 'Back to the flows';
  const opened: Page = {
    id: 'opened',
    slidesIn: true,
    swipesBack: true,
    isSeeThrough: false,
    onBack: () => send({ _tag: 'Left' }),
    draw: (back) => <Opened self={self} onBack={back} />,
  };
  const watching: Page = {
    id: 'watching',
    slidesIn: !strip,
    swipesBack: !strip,
    isSeeThrough: strip,
    onBack: () => send({ _tag: own ? 'Stopped' : 'Left' }),
    draw: (back) => (
      <Watching
        rows={partRows(self)}
        said={flowSaid(self)}
        isSpread={model.isSpread}
        onSpread={
          props.isCard ? (isSpread) => send({ _tag: 'Spread', isSpread }) : null
        }
        onSeek={(to) => send({ _tag: 'Sought', to })}
        top={(action) => (
          <Top self={self} backTo={backTo} onBack={back}>
            {action}
          </Top>
        )}
        back={
          <Button
            variant="quiet"
            size="icon"
            aria-label={backTo}
            onClick={back}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
        }
        toggle={<PlayToggle {...self} />}
        controls={<Controls {...self} />}
      />
    ),
  };
  const pages = (
    <Pages
      first={<Home {...self} />}
      pages={[
        ...(isInFlow(self) && own ? [opened] : []),
        ...(isInFlow(self) && isShowingTimeline(self) ? [watching] : []),
      ]}
    />
  );
  return props.isCard ? <Card isSeeThrough={strip}>{pages}</Card> : pages;
}
