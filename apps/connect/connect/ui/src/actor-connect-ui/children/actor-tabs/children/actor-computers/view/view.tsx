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
import { computersSeen } from '../../../../../shared/index.ts';
import type { AccountAsk } from '../../../../../shared/index.ts';
import { failureMessage, isLoading, isUnknown } from '../../../shared/index.ts';
import type { ComputersShape } from '../shape.ts';
import { pageOutcome } from '../shared/index.ts';
import { ComputerRows } from './computer-rows.tsx';
import { ConnectAnother, FirstComputer } from './connect-computer.tsx';
import { HomeTitle } from './home-title.tsx';
import { LoadingRows } from './loading-rows.tsx';
import { SettingsPage } from './settings-page.tsx';
import { accountNotice, outcomeNotice } from './shared/index.ts';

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
  const {
    account,
    accounts,
    switchingTo,
    accountProblem,
    connections,
    at,
    update,
  } = self.props;
  const known = { data };
  const computers = computersSeen(known);
  const failure = failureMessage(known);
  const isReloading = state._tag === 'Reloading';
  const reload = () => send({ _tag: 'ReloadAsked' });
  const ask = (asked: AccountAsk) => send({ _tag: 'AccountAsked', ask: asked });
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
              at._tag === 'Computers' ? outcomeNotice(pageOutcome(self)) : null,
            ]}
            header={
              <Header>
                <HomeTitle
                  known={known}
                  update={update}
                  email={account.email}
                  isReloading={isReloading}
                  onReload={reload}
                  onUpdate={() => send({ _tag: 'UpdateAsked' })}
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
                <ComputerRows
                  computers={computers}
                  connections={connections}
                  onOpen={(computerId) =>
                    send({ _tag: 'Went', to: { _tag: 'Computer', computerId } })
                  }
                />
              ))}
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
