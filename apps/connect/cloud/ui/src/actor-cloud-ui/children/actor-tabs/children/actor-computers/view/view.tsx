import type { ReactNode } from 'react';
import { RotateCwIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { computersSeen } from '../../../../../shared/index.ts';
import {
  failureMessage,
  isLoading,
  isReading,
  isUnknown,
  newVersions,
  offeredApps,
  versionOfConnect,
  yourApps,
} from '../../../shared/index.ts';
import type { ComputersShape } from '../shape.ts';
import { pageOutcome } from '../shared/index.ts';
import { AccountMenu } from './account-menu.tsx';
import { AddApp } from './add-app.tsx';
import { AppRows } from './app-rows.tsx';
import { ComputerRows } from './computer-rows.tsx';
import { ConnectAnother, FirstComputer } from './connect-computer.tsx';
import { LoadingRows } from './loading-rows.tsx';
import { OutcomeNote } from './shared/index.ts';
import { PageReady, UpdateReady } from './update-ready.tsx';

const HEADER_BUTTON_CLASS = '-my-3 -mr-3 flex self-center';

export function Body(
  self: ViewPropsOf<typeof ComputersShape> & {
    readonly pages: ReadonlyArray<{
      readonly name: string;
      readonly page: ReactNode;
    }>;
  },
) {
  const { root, data, send } = self;
  const [opened] = self.pages;
  const { account, connections, at } = self.props;
  const known = { data };
  const computers = computersSeen(known);
  const apps = yourApps(known);
  const offered = offeredApps(known);
  const failure = failureMessage(known);
  const connect = versionOfConnect(known);
  const reload = () => send({ _tag: 'ReloadAsked' });
  const add = (app: string) => send({ _tag: 'AppAdded', app });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail
        name="Computers"
        align="center"
        onBack={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
        over={opened && <Trail name={opened.name}>{opened.page}</Trail>}
      >
        <Page
          header={
            <Header>
              <HeaderTitle subtitle={connect && `Version ${connect}`}>
                Connect
              </HeaderTitle>
              <HeaderActions>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Reload"
                  disabled={isReading(known)}
                  onClick={reload}
                >
                  <RotateCwIcon aria-hidden />
                </Button>
                <AccountMenu
                  account={account}
                  onSignOut={() => send({ _tag: 'SignOutAsked' })}
                />
              </HeaderActions>
            </Header>
          }
        >
          <OutcomeNote outcome={pageOutcome(self)} />
          {failure !== null && (
            <p
              role="alert"
              className="pt-3 text-label text-pretty text-muted-foreground"
            >
              {failure}.{' '}
              {isUnknown(known)
                ? 'Press Reload to try again.'
                : 'This is what it said last.'}
            </p>
          )}
          <UpdateReady
            versions={newVersions(known)}
            notUpdated={self.model.notUpdated}
            onUpdate={() => send({ _tag: 'UpdateAsked' })}
            onUpdateApp={(app) => send({ _tag: 'AppUpdateAsked', app })}
          />
          {self.model.isPageOld && (
            <PageReady onReload={() => send({ _tag: 'PageAsked' })} />
          )}
          {!isUnknown(known) && (
            <>
              <ListSection
                title="Computers"
                className="mt-4"
                end={
                  computers.length > 0 && (
                    <span className={HEADER_BUTTON_CLASS}>
                      <ConnectAnother email={account.email} onReload={reload} />
                    </span>
                  )
                }
              >
                {isLoading(known) ? (
                  <LoadingRows />
                ) : computers.length === 0 ? (
                  <FirstComputer
                    email={account.email}
                    isReading={isReading(known)}
                    onReload={reload}
                  />
                ) : (
                  <ComputerRows
                    known={known}
                    connections={connections}
                    at={at}
                    onChange={(computerId, to) =>
                      send({ _tag: 'ComputerChanged', computerId, to })
                    }
                    onOpen={(computerId) =>
                      send({
                        _tag: 'Went',
                        to: { _tag: 'Computer', computerId },
                      })
                    }
                  />
                )}
              </ListSection>
              <ListSection
                title="Apps"
                end={
                  apps.length > 0 &&
                  offered.length > 0 && (
                    <span className={HEADER_BUTTON_CLASS}>
                      <AddApp apps={offered} onAdd={add} />
                    </span>
                  )
                }
              >
                {isLoading(known) ? (
                  <LoadingRows />
                ) : apps.length === 0 ? (
                  <div className="flex flex-col items-start gap-3">
                    <p className="text-body text-pretty text-muted-foreground">
                      Add an App, then choose which Computers run it.
                    </p>
                    <AddApp apps={offered} onAdd={add} isFirst />
                  </div>
                ) : (
                  <AppRows
                    known={known}
                    at={at}
                    onGo={(app) =>
                      send({ _tag: 'Went', to: { _tag: 'OpenApp', app } })
                    }
                    onOpen={(app) =>
                      send({ _tag: 'Went', to: { _tag: 'App', app } })
                    }
                  />
                )}
              </ListSection>
            </>
          )}
        </Page>
      </Trail>
    </div>
  );
}
