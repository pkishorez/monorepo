import { useState, type ReactNode } from 'react';
import { EllipsisIcon, ExternalLinkIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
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
import { LoadingBlock, ProgressBlock, StepsAndLog } from './working.tsx';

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
        <StaleBanner>
          You’re offline. Showing what this phone saved{age}.
        </StaleBanner>
      );
    case 'Away':
      return (
        <StaleBanner>
          {props.computerName} is offline. This is the video as it was{age}.
        </StaleBanner>
      );
    case 'NotRunning':
      return (
        <StaleBanner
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
  const { props } = self;
  const phase = phaseOf(self);
  const title = titleOf(self);
  const shown = phase !== 'Loading' && phase !== 'Gone';
  const bar: WatchBar = {
    title:
      phase === 'Loading' ? (
        <Skeleton className="my-1 h-[calc(1lh-0.5rem)] w-48" />
      ) : (
        (title ?? 'Video')
      ),
    subtitle: (
      <>
        {props.computerName} · {props.name}
      </>
    ),
    end: shown ? <More {...self} /> : null,
  };

  const page = (() => {
    switch (phase) {
      case 'Done':
        return <Watch {...self} bar={bar} clip={clip} />;
      case 'Loading':
        return (
          <Page {...bar}>
            <div role="status" aria-label="Loading the video">
              <LoadingBlock />
            </div>
          </Page>
        );
      case 'Working':
        return (
          <Page
            {...bar}
            dock={
              <ActionDock self={self} action="stop" variant="secondary">
                Stop
              </ActionDock>
            }
          >
            <Banner {...self} />
            <ProgressBlock {...self} />
            <StepsAndLog {...self} log={log} />
          </Page>
        );
      case 'Stopped':
        return (
          <Page
            {...bar}
            dock={
              <ActionDock self={self} action="resume" variant="primary">
                Resume
              </ActionDock>
            }
          >
            <Banner {...self} />
            <ProgressBlock {...self} />
            <StepsAndLog {...self} log={log} />
          </Page>
        );
      case 'Failed':
        return (
          <Page
            {...bar}
            dock={
              <ActionDock self={self} action="resume" variant="primary">
                Try again
              </ActionDock>
            }
          >
            <Banner {...self} />
            <Failed {...self} />
            <StepsAndLog {...self} log={log} />
          </Page>
        );
      case 'Gone':
        return (
          <Page {...bar}>
            <div className="flex min-h-[50dvh] items-center justify-center p-6">
              <p className="max-w-xs text-center text-body text-balance text-muted-foreground">
                {goneLineOf(self)}
              </p>
            </div>
          </Page>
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
