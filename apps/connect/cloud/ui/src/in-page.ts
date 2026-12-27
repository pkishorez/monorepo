import { Effect, Schedule, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { AccountAsk } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { serveConnectUi } from './rpc/for-connect-ui/index.ts';
import { Cloud } from './services/cloud/contract/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { Page } from './services/page/contract/index.ts';
import { page } from './services/page/fake/index.ts';

export const cloudUiFakes = [page] as const;

const changeAccounts = (ask: AccountAsk) =>
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    switch (ask._tag) {
      case 'Add':
        return yield* accounts.signIn({ provider: 'google' });
      case 'SwitchTo':
        return yield* accounts.switchTo(ask.id);
      case 'SignOut':
        return yield* accounts.signOut();
      case 'SignOutAll':
        return yield* accounts.signOutAll;
    }
  });

const signedIn = ({ state }: Accounts['Service']) =>
  Stream.filter(state, (now) => now._tag === 'SignedIn');

const firstConnect = Effect.flatMap(Cloud, ({ release }) => release).pipe(
  Effect.flatMap(({ connect }) => Effect.fromNullishOr(connect)),
  Effect.retry(Schedule.spaced('1 second')),
);

export const runCloudUi = (cloud: string, port: MessagePort) =>
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    const { reload } = yield* Page;
    const { release } = yield* Cloud;
    yield* Stream.runHead(signedIn(accounts));
    const connect = yield* firstConnect;
    const scope = yield* Effect.scope;
    yield* serveConnectUi(
      {
        connectServer: connect.server,
        accounts: Stream.map(signedIn(accounts), (now) => ({
          account: now.active,
          accounts: now.accounts,
          switchingTo: now.switchingTo?.id ?? null,
          problem: null,
        })),
        changeAccounts: (ask) =>
          changeAccounts(ask).pipe(
            Effect.provideService(Accounts, accounts),
            Effect.ignore,
            Effect.forkIn(scope),
            Effect.asVoid,
          ),
        checkRelease: release.pipe(
          Effect.flatMap((now) =>
            now.connect?.server === connect.server ? Effect.void : reload,
          ),
          Effect.ignore,
        ),
      },
      port,
    );
    return yield* Effect.never;
  }).pipe(Effect.scoped, Effect.provide(cloudLayer(cloud)));
