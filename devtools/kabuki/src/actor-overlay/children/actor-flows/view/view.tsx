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
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Choices } from './choices.tsx';
import { Header } from './header.tsx';
import { FlowRows } from './list.tsx';
import { Pages } from './pages.tsx';
import { Player } from './player.tsx';
import { Scroll } from './scroll.tsx';
import { Steps } from './steps.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

function Sound({ model, send }: Self) {
  const { hasSound } = model;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="text-muted-foreground"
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
      <Header title="Flows">
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          aria-label="New flow"
          title="New flow"
          onClick={() => send({ _tag: 'AddingTurned', isAdding: true })}
        >
          <PlusIcon aria-hidden />
        </Button>
      </Header>
      <Scroll>
        {changed.length > 0 && (
          <FlowRows label="Changed" rows={changed} {...presses} />
        )}
        <FlowRows label="Flows" rows={flowRows(self)} {...presses} />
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
        back={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to the flows"
            onClick={onBack}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
        }
      >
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
            className="self-start"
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
