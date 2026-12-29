import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { AccountAsk } from '../../../../../shared/index.ts';
import {
  CONNECT,
  failureMessage,
  isLoading,
  isUnknown,
  releaseOf,
} from '../../../shared/index.ts';
import type { ComputersShape } from '../shape.ts';
import { isHapticsOn, pageOutcome } from '../shared/index.ts';
import { ConnectAnother, FirstComputer } from './connect-computer.tsx';
import { HomeTitle } from './home-title.tsx';
import { LoadingRows } from './loading-rows.tsx';
import { SettingsPage } from './settings-page.tsx';
import { accountNotice, OutcomeToasts } from './shared/index.ts';

const MAX_ACCOUNTS = 5;

export function Body(
  self: ViewPropsOf<typeof ComputersShape> & {
    readonly computers: ReadonlyArray<ReactNode>;
    readonly page: ReadonlyArray<ReactNode>;
  },
) {
  const { root, state, data, send, computers, page } = self;
  const {
    account,
    accounts,
    switchingTo,
    accountProblem,
    at,
    updates,
    connections,
  } = self.props;
  const known = { data };
  const failure = failureMessage(known);
  const isReloading = state._tag === 'Reloading';
  const reload = () => send({ _tag: 'ReloadAsked' });
  const ask = (asked: AccountAsk) => send({ _tag: 'AccountAsked', ask: asked });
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
            notices={[accountNotice(accountProblem)]}
            header={
              <Header>
                <HomeTitle
                  known={known}
                  connections={connections}
                  release={releaseOf(known, connections, updates, CONNECT)}
                  email={account.email}
                  isReloading={isReloading}
                  onReload={reload}
                  onUpdate={() => send({ _tag: 'UpdateAsked', which: CONNECT })}
                />
                <HeaderActions className="my-3 h-[1lh] self-start pr-2 text-screen md:my-1">
                  {computers.length > 0 && (
                    <ConnectAnother email={account.email} onReload={reload} />
                  )}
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
            {isLoading(known) && <LoadingRows />}
            {!isLoading(known) &&
              !isUnknown(known) &&
              (computers.length === 0 ? (
                <FirstComputer
                  email={account.email}
                  isReading={isReloading}
                  onReload={reload}
                />
              ) : (
                <div className="flex flex-col gap-4 pt-4">{computers}</div>
              ))}
          </Page>
        </TrailScreen>
        <TrailNext
          onOpenChange={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
        >
          {at._tag === 'Settings' && (
            <Trail>
              <TrailScreen name="Settings">
                <SettingsPage
                  account={account}
                  problem={accountProblem}
                  hasHaptics={isHapticsOn(data.haptics.value)}
                  onHaptics={(isOn) => send({ _tag: 'HapticsSwitched', isOn })}
                  onSignOut={() => ask({ _tag: 'SignOut' })}
                />
              </TrailScreen>
            </Trail>
          )}
          {page}
        </TrailNext>
      </Trail>
      <OutcomeToasts
        outcome={pageOutcome(self)}
        onUndo={({ computerId, id, local }) =>
          send(
            local === null
              ? { _tag: 'AppAdded', computerId, app: id }
              : { _tag: 'LocalAppAdded', computerId, ...local },
          )
        }
        onGone={(notice) => send({ _tag: 'NoticeGone', notice })}
      />
    </div>
  );
}
