import {
  ChevronLeftIcon,
  ChevronUpIcon,
  PlusIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  changedRows,
  choices,
  flowName,
  flowRows,
  flowSaid,
  hasFlows,
  isInFlow,
  isListed,
  partRows,
  placeInList,
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Choices } from './choices.tsx';
import { Header } from './header.tsx';
import { List } from './list.tsx';
import { Pages } from './pages.tsx';
import { Player } from './player.tsx';
import { Scroll } from './scroll.tsx';
import { Steps } from './steps.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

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

function FlowList(self: Self) {
  const { send } = self;
  if (!isListed(self))
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner label="Looking for the flows" />
      </div>
    );
  if (!hasFlows(self))
    return (
      <p className="p-4 text-caption text-pretty text-muted-foreground">
        No flows here. Only an app that runs on its fakes has them.
      </p>
    );
  const presses = {
    onOpen: (id: string) => send({ _tag: 'FlowOpened', id }),
    onFold: (id: string, isOpen: boolean) =>
      send({ _tag: 'Folded', id, isOpen }),
    onPlay: (id: string) => send({ _tag: 'PickPlayed', id }),
    onTick: (id: string, isSeen: boolean) =>
      send({ _tag: 'Ticked', id, isSeen }),
  };
  const changed = changedRows(self);
  return (
    <>
      <Header title="Flows" said="What a person does with this app">
        <Button
          variant="quiet"
          size="sm"
          onClick={() => send({ _tag: 'AddingTurned', isAdding: true })}
        >
          <PlusIcon aria-hidden />
          New flow
        </Button>
      </Header>
      <Scroll>
        {changed.length > 0 && (
          <div className="mx-2 rounded-surface bg-foreground/5">
            <List label="Changed" rows={changed} {...presses} />
          </div>
        )}
        <div className="px-2">
          <List label="Flows" rows={flowRows(self)} {...presses} />
        </div>
      </Scroll>
    </>
  );
}

function OneFlow({
  self,
  onBack,
}: {
  readonly self: Self;
  readonly onBack: () => void;
}) {
  const { model, send } = self;
  const { isAdding, story, flow } = model;
  const next = flow === null ? choices(self) : [];
  return (
    <>
      <Header
        title={flowName(self)}
        said={flowSaid(self)}
        lead={
          <Button
            variant="quiet"
            size="icon"
            aria-label="Back to the flows"
            onClick={onBack}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
        }
      >
        <span className="shrink-0 px-1 text-caption text-muted-foreground tabular-nums">
          {placeInList(self)}
        </span>
        <Sound {...self} />
      </Header>
      <Scroll key={flow}>
        {story.length > 0 && (
          <Steps
            rows={partRows(self)}
            onPlayFrom={(to) => send({ _tag: 'Sought', to })}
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
      {story.length > 0 && <Player {...self} />}
    </>
  );
}

export function Body(self: Self) {
  return (
    <Pages
      first={<FlowList {...self} />}
      page={
        isInFlow(self)
          ? {
              onBack: () => self.send({ _tag: 'Left' }),
              draw: (back) => <OneFlow self={self} onBack={back} />,
            }
          : null
      }
    />
  );
}
