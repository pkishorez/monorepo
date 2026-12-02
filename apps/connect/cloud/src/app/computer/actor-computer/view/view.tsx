import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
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
import { Dock, Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  StatusDot,
  type StatusTone,
} from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  router,
  runnerName,
  shownOf,
  stateWord,
  toneOf,
} from '../../../logic/shared/index.ts';
import {
  Failure,
  PluginIcon,
  RowsSkeleton,
  SavedBanner,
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
    <Page
      title={
        computer?.name ?? (saved.computers === null ? 'Computer' : 'Not found')
      }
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
          <Dock reason={blocked ?? undefined} shortcut="n" bar>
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
            to={router.Computers()}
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
    </Page>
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
        <ListSection
          key={section.plugin}
          title={
            <span className="flex items-center gap-2">
              <PluginIcon plugin={section.plugin} className="size-3.5" />
              {section.title}
            </span>
          }
          end={
            <Button
              variant="ghost"
              size="xs"
              flush="end"
              disabled={addReason(self) !== null}
              aria-label={`Add a ${section.title} instance`}
              onClick={() =>
                self.send({ _tag: 'AddOpened', plugin: section.plugin })
              }
            >
              <PlusIcon aria-hidden />
              Add
            </Button>
          }
        >
          {section.instances.length === 0 ? (
            <p className="text-caption text-muted-foreground">
              Not running on {computer.name}.
            </p>
          ) : (
            <List navigable aria-label={`${section.title} Instances`}>
              {section.instances.map((instance) => {
                const shown = shownOf(instance);
                const unknown = !online;
                return (
                  <ListItem key={instance.name} divider="dot">
                    <Router.Link
                      to={router.Status({
                        id: computer.id,
                        plugin: instance.plugin,
                        instance: instance.name,
                      })}
                      {...ROW_DATA}
                      className={rowClass({ lines: 2 })}
                    >
                      <ListText>
                        <ListTitle>{instance.name}</ListTitle>
                        {shown._tag === 'Failed' ? (
                          <Failure className="truncate">{shown.why}</Failure>
                        ) : (
                          <ListCaption>
                            {runnerName(instance.runner)}
                            {shown._tag === 'Starting' &&
                              shown.line !== null &&
                              ` · ${shown.line}`}
                          </ListCaption>
                        )}
                      </ListText>
                      <State
                        tone={unknown ? 'idle' : toneOf(shown)}
                        stale={stale}
                      >
                        {unknown ? 'Unknown' : stateWord(shown)}
                      </State>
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

function State({
  tone,
  stale,
  children,
}: {
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground">
      {tone !== 'ready' && <StatusDot tone={tone} stale={stale} />}
      {children}
    </span>
  );
}
