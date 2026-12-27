import type { ReactNode } from 'react';
import { RotateCwIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { computersSeen, updateSeen } from '../../../../../shared/index.ts';
import type { AccountAsk } from '../../../../../shared/index.ts';
import {
  comingApps,
  failureMessage,
  isLoading,
  isUnknown,
  offeredApps,
  yourApps,
} from '../../../shared/index.ts';
import type { ComputersShape } from '../shape.ts';
import { pageOutcome } from '../shared/index.ts';
import { AppRows } from './app-rows.tsx';
import { ComputerCards } from './computer-cards.tsx';
import { ConnectAnother, FirstComputer } from './connect-computer.tsx';
import { HomeTitle } from './home-title.tsx';
import { LoadingCard, LoadingRows } from './loading-rows.tsx';
import { SettingsPage } from './settings-page.tsx';
import { accountNotice, AddApp, outcomeNotice } from './shared/index.ts';
import { UpdateReady } from './update-ready.tsx';

const MAX_ACCOUNTS = 5;

export function Body(
  self: ViewPropsOf<typeof ComputersShape> & {
    readonly pages: ReadonlyArray<{
      readonly name: string;
      readonly page: ReactNode;
    }>;
  },
) {
  const { root, state, data, send } = self;
  const { account, accounts, switchingTo, accountProblem, connections, at } =
    self.props;
  const known = { data };
  const computers = computersSeen(known);
  const apps = yourApps(known);
  const offered = offeredApps(known);
  const coming = comingApps(known);
  const failure = failureMessage(known);
  const update = state._tag === 'Updating' ? state.update : updateSeen(known);
  const isReloading = state._tag === 'Reloading';
  const reload = () => send({ _tag: 'ReloadAsked' });
  const ask = (asked: AccountAsk) => send({ _tag: 'AccountAsked', ask: asked });
  const add = (app: string) => send({ _tag: 'AppAdded', app });
  const goTo = (app: string) =>
    send({ _tag: 'Went', to: { _tag: 'OpenApp', app } });
  const openComputer = (computerId: string) =>
    send({ _tag: 'Went', to: { _tag: 'Computer', computerId } });
  const [opened] =
    at._tag === 'Settings'
      ? [
          {
            name: 'Settings',
            page: (
              <SettingsPage
                account={account}
                problem={accountProblem}
                onSignOut={() => ask({ _tag: 'SignOut' })}
              />
            ),
          },
        ]
      : self.pages;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name="Computers">
          <Page
            refresh={{
              busy: isReloading,
              failed: failure !== null,
              words: {
                busy: 'Checking your Computers',
                done: 'Checked',
                failed: 'Couldn’t check',
              },
              onRefresh: reload,
            }}
            notices={[
              accountNotice(accountProblem),
              outcomeNotice(pageOutcome(self)),
              update && {
                id: 'update',
                content: (
                  <UpdateReady
                    update={update}
                    isUpdating={state._tag === 'Updating'}
                    problem={self.model.notUpdated}
                    onUpdate={() => send({ _tag: 'UpdateAsked' })}
                  />
                ),
              },
            ]}
            header={
              <Header>
                <HomeTitle
                  known={known}
                  connections={connections}
                  hasUpdate={update !== null}
                  email={account.email}
                  isReloading={isReloading}
                  onReload={reload}
                  onOpen={openComputer}
                />
                <HeaderActions className="pr-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Reload"
                    className="pointer-coarse:hidden"
                    disabled={isReloading}
                    onClick={reload}
                  >
                    <RotateCwIcon aria-hidden />
                  </Button>
                  <AccountMenu
                    active={account}
                    accounts={accounts}
                    maxAccounts={MAX_ACCOUNTS}
                    busy={null}
                    switching={
                      switchingTo === null
                        ? null
                        : { id: switchingTo, shown: true }
                    }
                    failed={null}
                    onSwitch={(id) => ask({ _tag: 'SwitchTo', id })}
                    onAdd={() => ask({ _tag: 'Add' })}
                    onSignOut={() => ask({ _tag: 'SignOut' })}
                    onSignOutAll={() => ask({ _tag: 'SignOutAll' })}
                    onSettings={() =>
                      send({ _tag: 'Went', to: { _tag: 'Settings' } })
                    }
                  />
                </HeaderActions>
              </Header>
            }
          >
            {isUnknown(known) && (
              <>
                <p
                  role="alert"
                  className="pt-3 text-label text-pretty text-muted-foreground"
                >
                  {failure}.
                </p>
                <Button
                  variant="secondary"
                  className="mt-4"
                  disabled={isReloading}
                  onClick={reload}
                >
                  Try again
                </Button>
              </>
            )}
            {!isUnknown(known) && (
              <>
                <section aria-label="Computers" className="pt-3">
                  {isLoading(known) ? (
                    <LoadingCard />
                  ) : computers.length === 0 ? (
                    <FirstComputer
                      email={account.email}
                      isReading={isReloading}
                      onReload={reload}
                    />
                  ) : (
                    <div className="flex flex-col gap-3">
                      <ComputerCards
                        known={known}
                        connections={connections}
                        onChange={(computerId, to) =>
                          send({ _tag: 'ComputerChanged', computerId, to })
                        }
                        onOpen={openComputer}
                        onGo={goTo}
                      />
                      <ConnectAnother email={account.email} onReload={reload} />
                    </div>
                  )}
                </section>
                <ListSection title="Apps">
                  {isLoading(known) ? (
                    <LoadingRows />
                  ) : (
                    <>
                      {apps.length === 0 && (
                        <p className="pb-2 text-body text-pretty text-muted-foreground">
                          {computers.length === 0
                            ? 'Connect a Computer first. Then add Apps to it.'
                            : 'Add one, and it runs on your own Computer.'}
                        </p>
                      )}
                      <AppRows
                        known={known}
                        at={at}
                        end={
                          computers.length > 0 &&
                          offered.length + coming.length > 0 && (
                            <AddApp
                              line={
                                computers.length === 1
                                  ? 'It runs on your Computer, and gets a tab.'
                                  : 'You choose which Computers run it, and it gets a tab.'
                              }
                              apps={offered}
                              coming={coming}
                              onAdd={add}
                            />
                          )
                        }
                        onGo={goTo}
                        onOpen={(app) =>
                          send({ _tag: 'Went', to: { _tag: 'App', app } })
                        }
                      />
                    </>
                  )}
                </ListSection>
              </>
            )}
          </Page>
        </TrailScreen>
        <TrailNext
          onOpenChange={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
        >
          {opened && (
            <Trail>
              <TrailScreen name={opened.name}>{opened.page}</TrailScreen>
            </Trail>
          )}
        </TrailNext>
      </Trail>
    </div>
  );
}
