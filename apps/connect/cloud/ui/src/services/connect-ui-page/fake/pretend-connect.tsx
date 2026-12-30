import { useEffect, useState } from 'react';
import { Effect, Fiber, Stream } from 'effect';
import type { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import type {
  Accounts,
  CloudUiForConnectUi,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { GestureProvider } from '@kestack/use-gesture';
import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';

type CloudUi = RpcClient.FromGroup<
  typeof CloudUiForConnectUi,
  RpcClientError.RpcClientError
>;

const MAX_ACCOUNTS = 5;

const ask = <A, E>(call: Effect.Effect<A, E>) =>
  void Effect.runFork(Effect.ignore(call));

export function PretendConnect({ cloudUi }: { readonly cloudUi: CloudUi }) {
  const [now, setNow] = useState<Accounts | null>(null);
  useEffect(() => {
    const following = Effect.runFork(
      Effect.ignore(
        Stream.runForEach(cloudUi['Accounts.Watch'](), (accounts) =>
          Effect.sync(() => setNow(accounts)),
        ),
      ),
    );
    return () => void Effect.runFork(Fiber.interrupt(following));
  }, [cloudUi]);
  if (now === null) return null;
  return (
    <GestureProvider>
      <Trail align="center">
        <TrailScreen name="Connect">
          <Page
            header={
              <Header>
                <h1 className="min-w-0 flex-1 truncate py-3 pl-3 text-screen md:py-1">
                  Connect
                </h1>
                <HeaderActions className="pr-2">
                  <AccountMenu
                    active={now.account}
                    accounts={now.accounts}
                    maxAccounts={MAX_ACCOUNTS}
                    busy={null}
                    switching={
                      now.switchingTo === null
                        ? null
                        : { id: now.switchingTo, shown: true }
                    }
                    failed={null}
                    onSwitch={(id) => ask(cloudUi['Accounts.SwitchTo']({ id }))}
                    onAdd={() => ask(cloudUi['Accounts.Add']())}
                    onSignOut={() => ask(cloudUi['Accounts.SignOut']())}
                    onSignOutAll={() => ask(cloudUi['Accounts.SignOutAll']())}
                  />
                </HeaderActions>
              </Header>
            }
          >
            {now.problem !== null && (
              <p role="alert" className="pt-3 text-label text-destructive">
                {now.problem}
              </p>
            )}
            <section className="mt-3 flex flex-col gap-1 rounded-card border border-dashed border-foreground/25 p-5">
              <h2 className="text-lede font-semibold">Connect opens here</h2>
              <p className="text-body text-pretty text-muted-foreground">
                This stands in for Connect while you work on Cloud. It is open
                for {now.account.email}.
              </p>
            </section>
          </Page>
        </TrailScreen>
      </Trail>
    </GestureProvider>
  );
}
