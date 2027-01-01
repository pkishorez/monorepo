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
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import {
  changedRows,
  choices,
  flowName,
  flowRows,
  flowSaid,
  hasFlows,
  hasHappy,
  hasStates,
  inTab,
  isComponent,
  isInFlow,
  isListed,
  leftIn,
  partRows,
} from '../shared/index.ts';
import type { FlowsShape, Tab } from '../shape.ts';
import { Choices } from './choices.tsx';
import { Header } from './header.tsx';
import { FlowRows } from './list.tsx';
import { Pages } from './pages.tsx';
import { Player } from './player.tsx';
import { COLUMN_CLASS, Scroll } from './scroll.tsx';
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

const TABS: ReadonlyArray<{ readonly tab: Tab; readonly name: string }> = [
  { tab: 'flows', name: 'Flows' },
  { tab: 'states', name: 'States' },
];

function HappyPath({ model, send }: Self) {
  const { isHappyOnly } = model;
  return (
    <Button
      variant={isHappyOnly ? 'secondary' : 'ghost'}
      size="sm"
      className={isHappyOnly ? '' : 'text-muted-foreground'}
      aria-pressed={isHappyOnly}
      onClick={() => send({ _tag: 'HappyTurned', isOn: !isHappyOnly })}
    >
      Happy path
    </Button>
  );
}

function Names(self: Self) {
  return (
    <TabsList aria-label="What to show">
      {TABS.map(({ tab, name }) => {
        const left = leftIn(inTab(self, tab));
        return (
          <TabsTab key={tab} value={tab} aria-label={name}>
            {name}
            {left > 0 && (
              <span
                aria-hidden
                className="text-caption text-muted-foreground tabular-nums"
              >
                {left}
              </span>
            )}
          </TabsTab>
        );
      })}
    </TabsList>
  );
}

function Rows(self: Self) {
  const { model, send } = self;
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
      {changed.length > 0 && (
        <FlowRows label="Changed" rows={changed} {...presses} />
      )}
      <FlowRows
        label={model.tab === 'flows' ? 'Flows' : 'States'}
        rows={flowRows(self)}
        {...presses}
      />
    </>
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
  const actions = (
    <>
      {hasHappy(self) && <HappyPath {...self} />}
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
    </>
  );
  if (!hasStates(self))
    return (
      <>
        <Header title="Flows">{actions}</Header>
        <Scroll>
          <Rows {...self} />
        </Scroll>
      </>
    );
  const { tab } = self.model;
  return (
    <Tabs
      fill
      value={tab}
      onValueChange={(next) => {
        if (next !== null && next !== tab)
          send({ _tag: 'TabPicked', tab: next as Tab });
      }}
      className="gap-0"
    >
      <Header title={<Names {...self} />}>{tab === 'flows' && actions}</Header>
      <TabsPanels>
        {TABS.map((one) => (
          <TabsPanel key={one.tab} value={one.tab} className={COLUMN_CLASS}>
            <Rows {...inTab(self, one.tab)} />
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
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
  const isOfStates = isComponent(self);
  return (
    <>
      <Header
        title={flowName(self)}
        said={flowSaid(self)}
        back={
          <Button
            variant="ghost"
            size="icon"
            aria-label={isOfStates ? 'Back to the states' : 'Back to the flows'}
            onClick={onBack}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
        }
      >
        {!isOfStates && <Sound {...self} />}
      </Header>
      <Scroll key={flow}>
        {story.length > 0 && (
          <Steps
            label={isOfStates ? 'States' : 'Steps'}
            title={isOfStates ? 'Show this state' : 'Play from here'}
            rows={partRows(self)}
            onPlayFrom={(to, act = 0) => send({ _tag: 'Sought', to, act })}
            onFold={(id, isOpen) => send({ _tag: 'Folded', id, isOpen })}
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
