import { PlayIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { readOf, runningOf, unstoppedOf } from '../logic/shared/index.js';
import type { FakeAppsShape } from '../logic/shared/index.js';
import { AppRow } from './app-row.js';
import { BuildFailure, BuildRow } from './build.js';
import { StartDialog } from './start-dialog.js';

type Self = ViewPropsOf<typeof FakeAppsShape>;

export function Body(self: Self) {
  const { root, state, send } = self;
  const read = readOf(self);
  const unstopped = unstoppedOf(self);

  return (
    <div {...root} className="flex flex-col gap-4 pt-5">
      {read._tag === 'Failure' && runningOf(self).length > 0 && (
        <StaleBanner variant="failed">
          {read.error.message} This is what ran last.
        </StaleBanner>
      )}
      {unstopped !== null && (
        <StaleBanner
          variant="failed"
          action={{
            label: 'Try again',
            onClick: () =>
              send({ _tag: 'StopAsked', folder: unstopped.folder }),
          }}
        >
          Couldn’t stop {unstopped.name}. {unstopped.message}
        </StaleBanner>
      )}
      {state._tag === 'Failed' && (
        <BuildFailure
          state={state}
          onRetry={() => send({ _tag: 'RetryAsked' })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      )}
      <Running {...self} />
      <StartDialog
        open={state._tag === 'Choosing'}
        onDismiss={() => send({ _tag: 'Dismissed' })}
        onChoose={(folder) => send({ _tag: 'FolderChosen', folder })}
      />
    </div>
  );
}

function Running(self: Self) {
  const { model, state, send } = self;
  const read = readOf(self);
  const running = runningOf(self);

  if (read._tag === 'Pending') return <Loading />;
  if (running.length > 0 || state._tag === 'Building')
    return (
      <List aria-label="Fake Apps">
        {state._tag === 'Building' && (
          <BuildRow
            state={state}
            onCancel={() => send({ _tag: 'BuildCancelled' })}
          />
        )}
        {running.map((app) => (
          <AppRow
            key={app.id}
            app={app}
            stale={read._tag === 'Failure'}
            stopping={model.stopping.includes(app.folder)}
            onStop={() => send({ _tag: 'StopAsked', folder: app.folder })}
          />
        ))}
      </List>
    );
  if (read._tag === 'Failure')
    return (
      <Nothing icon={<UnplugIcon />} title="Can’t reach DevTools">
        {read.error.message}
      </Nothing>
    );
  if (state._tag === 'Failed') return null;
  return (
    <Nothing icon={<PlayIcon />} title="No Fake App is running">
      Start an app from its folder to use it with made-up data. It stays here
      until you stop it.
    </Nothing>
  );
}

function Nothing({
  icon,
  title,
  children,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Empty>
      <EmptyIcon>{icon}</EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

function Loading() {
  return (
    <div aria-busy>
      <List aria-label="Fake Apps">
        {[0, 1].map((key) => (
          <ListItem key={key} divider="dot">
            <div className={rowClass({ lines: 2, press: false })}>
              <Skeleton className="size-2 rounded-full" />
              <ListText>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-1 h-3 w-56" />
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
