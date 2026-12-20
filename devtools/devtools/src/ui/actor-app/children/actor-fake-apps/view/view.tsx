import { PlayIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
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
import { routes } from '../../../../routes.js';
import {
  BuildFailure,
  BuildRow,
  folderName,
} from '../../../view/shared/index.js';
import {
  glyphOf,
  openOf,
  pathIn,
  readOf,
  recentOf,
  runningOf,
  tabsOpenIn,
  unstoppedOf,
} from '../shared/index.js';
import type { FakeAppsShape } from '../shape.js';
import { RecentRow, RunningCard } from './app-row.js';
import { StartDialog } from './start-dialog.js';

type Self = ViewPropsOf<typeof FakeAppsShape>;

export function Body(self: Self) {
  const { root, state, send } = self;
  const read = readOf(self);
  const unstopped = unstoppedOf(self);

  return (
    <div {...root} className="flex flex-col gap-4 pt-2">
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
          title={`Couldn’t start ${folderName(state.folder)}`}
          message={state.message}
          onRetry={() => send({ _tag: 'RetryAsked' })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      )}
      <Apps {...self} />
      <OpenNow {...self} />
      <StartDialog
        open={state._tag === 'Choosing'}
        onDismiss={() => send({ _tag: 'Dismissed' })}
        onChoose={(folder) => send({ _tag: 'FolderChosen', folder })}
      />
    </div>
  );
}

function Apps(self: Self) {
  const { model, state, send } = self;
  const read = readOf(self);
  const running = runningOf(self);
  const recent = recentOf(self);
  const isBuilding = state._tag === 'Building';

  if (read._tag === 'Pending') return <Loading />;
  if (running.length > 0 || recent.length > 0 || isBuilding)
    return (
      <div className="*:first:mt-2">
        {(running.length > 0 || isBuilding) && (
          <ListSection title="Running">
            {isBuilding && (
              <List aria-label="Building">
                <BuildRow
                  folder={state.folder}
                  line={state.line}
                  onCancel={() => send({ _tag: 'BuildCancelled' })}
                />
              </List>
            )}
            <ul aria-label="Running" className="flex flex-col gap-3">
              {running.map((app) => (
                <RunningCard
                  key={app.id}
                  app={app}
                  glyph={glyphOf(app.name)}
                  tabs={tabsOpenIn(self, app.id)}
                  stopping={model.stopping.includes(app.folder)}
                  onStop={() => send({ _tag: 'StopAsked', folder: app.folder })}
                />
              ))}
            </ul>
          </ListSection>
        )}
        {recent.length > 0 && (
          <ListSection title="Recent">
            <List aria-label="Recent">
              {recent.map((app) => (
                <RecentRow
                  key={app.folder}
                  app={app}
                  disabled={isBuilding || read._tag === 'Failure'}
                  onStart={() =>
                    send({ _tag: 'RecentChosen', folder: app.folder })
                  }
                  onForget={() =>
                    send({ _tag: 'ForgetAsked', folder: app.folder })
                  }
                />
              ))}
            </List>
          </ListSection>
        )}
      </div>
    );
  if (read._tag === 'Failure')
    return (
      <Nothing icon={<UnplugIcon />} title="Can’t reach DevTools">
        {read.error.message}
      </Nothing>
    );
  if (state._tag === 'Failed') return null;
  return (
    <Nothing icon={<PlayIcon />} title="No apps yet">
      Start an app from its folder to use it with made-up data.
    </Nothing>
  );
}

function OpenNow(self: Self) {
  const tabs = openOf(self);
  if (tabs.length === 0) return null;
  return (
    <ListSection title="Open now">
      <List navigable aria-label="Open now">
        {tabs.map(({ name, app, url, leftAt }) => (
          <ListItem key={name}>
            {leftAt === null ? (
              <Router.Link
                {...ROW_DATA}
                to={routes.Tab({ name })}
                className={rowClass({ lines: 2 })}
              >
                <ListText>
                  <ListTitle>{app}</ListTitle>
                  <ListCaption>
                    {name} · {pathIn(url)}
                  </ListCaption>
                </ListText>
                <ListChevron />
              </Router.Link>
            ) : (
              <div className={rowClass({ lines: 2, press: false })}>
                <div className="min-w-0 flex-1 opacity-50">
                  <ListText>
                    <ListTitle>{app}</ListTitle>
                    <ListCaption>{name} · Not answering</ListCaption>
                  </ListText>
                </div>
              </div>
            )}
          </ListItem>
        ))}
      </List>
    </ListSection>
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
          <ListItem key={key}>
            <div className={rowClass({ lines: 2, press: false })}>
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
