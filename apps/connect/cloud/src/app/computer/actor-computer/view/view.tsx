import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { EllipsisIcon, PlusIcon } from 'lucide-react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  Dock,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  router,
  runnerName,
  shownOf,
  toneOf,
} from '../../../logic/shared/index.ts';
import {
  Chevron,
  Failure,
  Item,
  List,
  PRESS_CLASS,
  ROW_CLASS,
  RowsSkeleton,
  SavedBanner,
  Section,
} from '../../../view/shared/index.ts';
import {
  addReason,
  computerOf,
  type ComputerShape,
  dockerFor,
  onlineOf,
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
              <EllipsisIcon aria-hidden className="size-5!" />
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
          <Dock reason={blocked ?? undefined}>
            <Button
              disabled={blocked !== null}
              onClick={() => send({ _tag: 'AddOpened', plugin: null })}
              className="w-full"
            >
              <PlusIcon aria-hidden />
              Add instance
            </Button>
          </Dock>
        )
      }
    >
      {saved.computers === null ? (
        <div className="pt-4">
          <RowsSkeleton />
        </div>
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

function Listed(self: Self) {
  const saved = savedOf(self);
  const computer = computerOf(self)!;
  const online = onlineOf(self);
  const docker = dockerFor(self);
  const stale = !online || !saved.live;
  return (
    <>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-muted-foreground">
        <span className="flex items-center gap-2">
          <StatusDot tone={online ? 'ready' : 'idle'} stale={!saved.live} />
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
        <span className="font-mono">ke-connect {computer.version}</span>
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
        <Section key={section.plugin} className="mt-8">
          <h2 className="text-label">{section.title}</h2>
          {section.about !== null && (
            <p className="mt-0.5 text-caption text-pretty text-muted-foreground">
              {section.about}
            </p>
          )}
          {section.instances.length === 0 ? (
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-caption text-muted-foreground">
                Not running on {computer.name}.
              </p>
              <Button
                variant="ghost"
                disabled={addReason(self) !== null}
                onClick={() =>
                  self.send({ _tag: 'AddOpened', plugin: section.plugin })
                }
              >
                <PlusIcon aria-hidden />
                Add
              </Button>
            </div>
          ) : (
            <div className="mt-1.5">
              <List label={`${section.title} Instances`}>
                {section.instances.map((instance) => {
                  const shown = shownOf(instance);
                  return (
                    <Item key={instance.name} divider="dot">
                      <Router.Link
                        to={router.Status({
                          id: computer.id,
                          plugin: instance.plugin,
                          instance: instance.name,
                        })}
                        className={cn(ROW_CLASS, PRESS_CLASS, 'min-h-14')}
                      >
                        <StatusDot tone={toneOf(shown)} stale={stale} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex items-baseline gap-2">
                            <span className="truncate font-mono text-body">
                              {instance.name}
                            </span>
                            <span className="text-caption text-muted-foreground">
                              {runnerName(instance.runner)}
                            </span>
                          </span>
                          {shown._tag === 'Failed' ? (
                            <Failure className="line-clamp-2">
                              Failed: {shown.why}
                            </Failure>
                          ) : shown._tag === 'Starting' &&
                            shown.line !== null ? (
                            <span className="truncate font-mono text-caption text-muted-foreground">
                              {shown.line}
                            </span>
                          ) : null}
                        </span>
                        {shown._tag !== 'Failed' &&
                          !(
                            shown._tag === 'Starting' && shown.line !== null
                          ) && (
                            <span className="text-caption text-muted-foreground">
                              {stale && !online ? 'Unknown' : shown._tag}
                            </span>
                          )}
                        <Chevron />
                      </Router.Link>
                    </Item>
                  );
                })}
              </List>
            </div>
          )}
        </Section>
      ))}
    </>
  );
}
