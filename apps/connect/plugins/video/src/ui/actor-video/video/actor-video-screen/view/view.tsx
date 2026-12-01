import { useState, type ReactNode } from 'react';
import { EllipsisIcon, ExternalLinkIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Dock,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Action, VideoScreenShape } from '../logic/shared/index.ts';
import {
  goneLineOf,
  phaseOf,
  reasonOf,
  titleOf,
  videoOf,
  writableOf,
  youtubeOf,
} from '../logic/shared/selectors/index.ts';
import { Delete } from './delete.tsx';
import { Failed } from './failed.tsx';
import { Watch, type WatchBar } from './watch/index.ts';
import { LoadingBlock, ProgressBlock, StepsAndLog, Title } from './working.tsx';

type Self = ViewPropsOf<typeof VideoScreenShape>;

type BodyProps = Self & {
  readonly log: ReactNode;
  readonly clip: ReactNode;
};

const ASKED = { stop: 'StopAsked', resume: 'ResumeAsked' } as const;

function useShown(self: Self): Self {
  const removing = self.model.busy === 'remove' && videoOf(self) === null;
  const [kept, setKept] = useState(self.data);
  if (!removing && kept !== self.data) setKept(self.data);
  return removing ? { ...self, data: kept } : self;
}

function Banner(self: Self) {
  const { props, send } = self;
  const age =
    props.savedAt === null ? null : (
      <>
        {' '}
        <b>
          <Freshness at={props.savedAt} />
        </b>
      </>
    );
  switch (props.block) {
    case null:
      return null;
    case 'Offline':
      return (
        <StaleBanner className="mt-4">
          You’re offline. Showing what this phone saved{age}.
        </StaleBanner>
      );
    case 'Away':
      return (
        <StaleBanner className="mt-4">
          {props.computerName} is offline. This is the video as it was{age}.
        </StaleBanner>
      );
    case 'NotRunning':
      return (
        <StaleBanner
          className="mt-4"
          variant={props.status?._tag === 'Failed' ? 'failed' : 'stale'}
          action={{
            label: 'See what’s wrong',
            onClick: () => send({ _tag: 'StatusAsked' }),
          }}
        >
          Video isn’t running on {props.computerName}. This is the video as this
          phone saved it{age}.
        </StaleBanner>
      );
  }
}

function ActionDock({
  self,
  action,
  variant,
  children,
}: {
  readonly self: Self;
  readonly action: Exclude<Action, 'remove'>;
  readonly variant: 'primary' | 'secondary';
  readonly children: ReactNode;
}) {
  const { model, send } = self;
  const busy = model.busy === action;
  return (
    <Dock reason={reasonOf(self)}>
      <Button
        variant={variant}
        disabled={!writableOf(self) || model.busy !== null}
        focusableWhenDisabled={busy}
        onClick={() => send({ _tag: ASKED[action] })}
      >
        {busy && <Spinner aria-hidden />}
        {children}
      </Button>
      {model.problem !== null && model.sheet === 'none' && (
        <p
          role="alert"
          className="text-center text-caption text-pretty text-failed-foreground"
        >
          {model.problem}
        </p>
      )}
    </Dock>
  );
}

function More(self: Self) {
  const youtube = youtubeOf(self);
  return (
    <Menu
      onAction={(value) => {
        if (value === 'delete') self.send({ _tag: 'DeleteAsked' });
      }}
    >
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="More for this video"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        {youtube !== null && (
          <MenuItem
            render={<a href={youtube} target="_blank" rel="noreferrer" />}
          >
            <ExternalLinkIcon aria-hidden />
            Open on YouTube
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem value="delete" destructive>
          <Trash2Icon aria-hidden />
          Delete video
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Body({ log, clip, ...given }: BodyProps) {
  const self = useShown(given);
  const { model, props, send } = self;
  const phase = phaseOf(self);
  const title = titleOf(self);
  const shown = phase !== 'Loading' && phase !== 'Gone';
  const bar: WatchBar = {
    start: <StackBack onUp={() => send({ _tag: 'UpAsked' })}>Videos</StackBack>,
    title: shown ? (title ?? undefined) : undefined,
    subtitle: (
      <>
        {props.computerName} · {props.name}
      </>
    ),
    end: shown ? <More {...self} /> : null,
  };
  const screen = {
    ...bar,
    swipe: model.sheet === 'none',
  };

  const page = (() => {
    switch (phase) {
      case 'Done':
        return <Watch {...self} bar={bar} clip={clip} />;
      case 'Loading':
        return (
          <StackScreen {...screen} largeTitle={<Title title={null} />}>
            <div role="status" aria-label="Loading the video">
              <LoadingBlock />
            </div>
          </StackScreen>
        );
      case 'Working':
        return (
          <StackScreen
            {...screen}
            largeTitle={<Title title={title} />}
            dock={
              <ActionDock self={self} action="stop" variant="secondary">
                Stop
              </ActionDock>
            }
          >
            <Banner {...self} />
            <ProgressBlock {...self} />
            <StepsAndLog {...self} log={log} />
          </StackScreen>
        );
      case 'Stopped':
        return (
          <StackScreen
            {...screen}
            largeTitle={<Title title={title} />}
            dock={
              <ActionDock self={self} action="resume" variant="primary">
                Resume
              </ActionDock>
            }
          >
            <Banner {...self} />
            <ProgressBlock {...self} />
            <StepsAndLog {...self} log={log} />
          </StackScreen>
        );
      case 'Failed':
        return (
          <StackScreen
            {...screen}
            largeTitle={<Title title={title} />}
            dock={
              <ActionDock self={self} action="resume" variant="primary">
                Try again
              </ActionDock>
            }
          >
            <Banner {...self} />
            <Failed {...self} />
            <StepsAndLog {...self} log={log} />
          </StackScreen>
        );
      case 'Gone':
        return (
          <StackScreen {...screen}>
            <div className="flex min-h-[50dvh] items-center justify-center p-6">
              <p className="max-w-xs text-center text-body text-balance text-muted-foreground">
                {goneLineOf(self)}
              </p>
            </div>
          </StackScreen>
        );
    }
  })();

  return (
    <>
      {page}
      <Delete {...self} />
    </>
  );
}
