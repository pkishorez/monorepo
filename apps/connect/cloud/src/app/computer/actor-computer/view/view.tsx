import type { MouseEvent } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { EllipsisIcon, PlusIcon } from 'lucide-react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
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
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  type Route,
  router,
  shownOf,
  toneOf,
} from '../../../logic/shared/index.ts';
import {
  Failure,
  RowsSkeleton,
  SavedBanner,
} from '../../../view/shared/index.ts';
import {
  addReason,
  computerOf,
  type ComputerShape,
  dockerFor,
  onlineOf,
  openOf,
  savedOf,
  sectionsOf,
} from '../logic/shared/index.ts';
import { AddSheet } from './add-sheet.tsx';
import { ComputerDialogs } from './dialogs.tsx';

type Self = ViewPropsOf<typeof ComputerShape>;

export function Body(self: Self) {
  const { model, send } = self;
  const saved = savedOf(self);
  const computer = computerOf(self);
  const blocked = addReason(self);
  return (
    <StackScreen
      column
      start={
        <StackBack onUp={() => send({ _tag: 'Upped' })}>Connect</StackBack>
      }
      title={computer?.name}
      largeTitle={
        computer?.name ?? (saved.computers === null ? undefined : 'Not found')
      }
      swipe={model.adding === null && model.dialog === null}
      end={
        computer && (
          <Menu>
            <MenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="More for this Computer"
                />
              }
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                onSelect={() =>
                  send({ _tag: 'DialogOpened', dialog: 'rename' })
                }
              >
                Rename
              </MenuItem>
              <MenuItem
                destructive
                onSelect={() =>
                  send({ _tag: 'DialogOpened', dialog: 'remove' })
                }
              >
                Remove Computer
              </MenuItem>
            </MenuContent>
          </Menu>
        )
      }
      dock={
        computer && (
          <Dock reason={blocked ?? undefined} shortcut="n">
            <Button
              disabled={blocked !== null}
              onClick={() => send({ _tag: 'AddOpened', plugin: null })}
            >
              <PlusIcon aria-hidden />
              Add instance
            </Button>
          </Dock>
        )
      }
    >
      {saved.computers === null ? (
        <RowsSkeleton />
      ) : computer === null ? (
        <p className="pt-2 text-body text-muted-foreground">
          You have no Computer called {model.id}.{' '}
          <Router.Link
            to={router.Home()}
            className="text-foreground underline underline-offset-4"
          >
            See your Computers
          </Router.Link>
        </p>
      ) : (
        <Listed {...self} />
      )}
      {computer && <AddSheet {...self} />}
      {computer && <ComputerDialogs {...self} />}
    </StackScreen>
  );
}

const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

function Listed(self: Self) {
  const saved = savedOf(self);
  const computer = computerOf(self)!;
  const online = onlineOf(self);
  const docker = dockerFor(self);
  const stale = !online || !saved.live;
  const open = openOf(useRouter<Route>().route, computer.id);
  return (
    <>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-muted-foreground">
        <span className="flex gap-1.5">
          <ListDot
            line="caption"
            tone={online ? 'ready' : 'idle'}
            stale={!saved.live}
          />
          {online && saved.live ? (
            'Online'
          ) : online && saved.savedAt !== null ? (
            <span>
              Online <Freshness at={saved.savedAt} />
            </span>
          ) : (
            <span>
              Offline, seen <Freshness at={computer.lastSeen} />
            </span>
          )}
        </span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">ke-connect {computer.version}</span>
        {docker !== 'unknown' && (
          <>
            <span aria-hidden>·</span>
            {docker === 'running' ? (
              'Docker running'
            ) : (
              <span className="text-stale-foreground">
                Docker not available
              </span>
            )}
          </>
        )}
      </p>
      <SavedBanner
        saved={saved}
        computer={computer}
        onRetry={() => self.send({ _tag: 'Retried' })}
      />
      {sectionsOf(self).map((section) => (
        <ListSection key={section.plugin} title={section.title}>
          {section.instances.length === 0 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-caption text-muted-foreground">
                Not running on {computer.name}.
              </p>
              <Button
                variant="ghost"
                disabled={addReason(self) !== null}
                onClick={() =>
                  self.send({ _tag: 'AddOpened', plugin: section.plugin })
                }
                flush="end"
              >
                <PlusIcon aria-hidden />
                Add
              </Button>
            </div>
          ) : (
            <List navigable aria-label={`${section.title} Instances`}>
              {section.instances.map((instance) => {
                const shown = shownOf(instance);
                const current =
                  open?.plugin === instance.plugin &&
                  open.instance === instance.name;
                const line =
                  shown._tag === 'Failed' ? (
                    <Failure className="line-clamp-2">
                      Failed: {shown.why}
                    </Failure>
                  ) : shown._tag === 'Starting' && shown.line !== null ? (
                    <ListCaption>{shown.line}</ListCaption>
                  ) : null;
                return (
                  <ListItem key={instance.name} divider="dot">
                    <Router.Link
                      to={router.Status({
                        id: computer.id,
                        plugin: instance.plugin,
                        instance: instance.name,
                      })}
                      aria-current={current ? 'page' : undefined}
                      onClick={(event) => {
                        if (open === null || !plainClick(event)) return;
                        event.preventDefault();
                        if (current) return;
                        self.send({
                          _tag: 'InstancePicked',
                          plugin: instance.plugin,
                          instance: instance.name,
                        });
                      }}
                      {...ROW_DATA}
                      className={rowClass({ lines: line === null ? 1 : 2 })}
                    >
                      <ListDot tone={toneOf(shown)} stale={stale} />
                      <ListText>
                        <ListTitle>{instance.name}</ListTitle>
                        {line}
                      </ListText>
                      {line === null && (
                        <span className="text-caption text-muted-foreground">
                          {stale && !online ? 'Unknown' : shown._tag}
                        </span>
                      )}
                      <ListChevron />
                    </Router.Link>
                  </ListItem>
                );
              })}
            </List>
          )}
        </ListSection>
      ))}
    </>
  );
}
