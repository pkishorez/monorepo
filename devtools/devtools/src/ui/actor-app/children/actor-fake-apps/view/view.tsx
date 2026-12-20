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
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { routes } from '../../../../routes.js';
import { whereLine } from '../../../view/shared/index.js';
import {
  glyphOf,
  groupsOf,
  keptOf,
  openOf,
  pathIn,
  readOf,
  tabsOpenIn,
  urlOf,
} from '../shared/index.js';
import type { FakeAppsShape } from '../shape.js';
import { AppRow } from './app-row.js';
import { RemoveDialog } from './remove-dialog.js';

type Self = ViewPropsOf<typeof FakeAppsShape>;

export function Body(self: Self & { readonly addApp: ReactNode }) {
  const { root, model, state, send, addApp } = self;
  const read = readOf(self);
  const kept = keptOf(self);
  const unbuilt = kept.find(({ id }) => id === model.unbuilt?.id);
  const removing = kept.find(({ id }) => id === model.removing);

  return (
    <div {...root} className="flex flex-col gap-4 pt-2">
      {read._tag === 'Failure' && kept.length > 0 && (
        <StaleBanner variant="failed">
          {read.error.message} This is what it said last.
        </StaleBanner>
      )}
      {unbuilt !== undefined && model.unbuilt !== null && (
        <StaleBanner
          variant="failed"
          action={{
            label: 'Try again',
            onClick: () => send({ _tag: 'RebuildAsked', id: unbuilt.id }),
          }}
        >
          Couldn’t rebuild {unbuilt.name}.{' '}
          {model.unbuilt.message.split('\n')[0]}
        </StaleBanner>
      )}
      <Apps {...self} />
      <OpenNow {...self} />
      <Dialog
        phone="top"
        open={state._tag !== 'Idle'}
        onOpenChange={(next: boolean) => {
          if (!next) send({ _tag: 'Dismissed' });
        }}
      >
        <DialogContent>{addApp}</DialogContent>
      </Dialog>
      <RemoveDialog
        app={removing ?? null}
        tabs={removing === undefined ? null : tabsOpenIn(self, removing.id)}
        onConfirm={() => send({ _tag: 'RemoveConfirmed' })}
        onCancel={() => send({ _tag: 'RemoveCancelled' })}
      />
    </div>
  );
}

function Apps(self: Self) {
  const { model, send } = self;
  const read = readOf(self);
  const kept = keptOf(self);

  if (read._tag === 'Pending') return <Loading />;
  if (kept.length > 0)
    return (
      <div className="flex flex-col gap-2">
        {groupsOf(self).map(({ key, title, branch, apps }) => (
          <ListSection
            key={key}
            title={
              <>
                {title}
                {branch !== null && (
                  <span className="font-normal"> · {branch}</span>
                )}
              </>
            }
          >
            <List aria-label={title}>
              {apps.map((app) => (
                <AppRow
                  key={app.id}
                  app={app}
                  glyph={glyphOf(app.name)}
                  caption={
                    key === 'other' || !app.where.found
                      ? whereLine(app.where)
                      : app.where.path || 'Top folder'
                  }
                  url={urlOf(self, app.id)}
                  tabs={tabsOpenIn(self, app.id)}
                  rebuilding={model.rebuilding.includes(app.id)}
                  onRebuild={() => send({ _tag: 'RebuildAsked', id: app.id })}
                  onRemove={() => send({ _tag: 'RemoveAsked', id: app.id })}
                />
              ))}
            </List>
          </ListSection>
        ))}
      </div>
    );
  if (read._tag === 'Failure')
    return (
      <Nothing icon={<UnplugIcon />} title="Can’t reach DevTools">
        {read.error.message}
      </Nothing>
    );
  return (
    <Nothing icon={<PlayIcon />} title="No apps yet">
      Add an app from a Project to use it with made-up data.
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
