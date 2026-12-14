import { Effect, Layer } from 'effect';
import { Accounts as SignedInAccounts } from '@kestack/auth-toolkit/client';
import { browserAccountsTable } from '@kestack/auth-toolkit/client/browser';
import type { deviceAccountsTable } from '@kestack/auth-toolkit/client/device';
import { device } from '@kestack/auth-toolkit/client/device';
import type { StdTableService } from '@kestack/std-toolkit/db';
import shell from '@kestack/connect-shell/shell';
import { accounts, AuthSession } from '@kestack/plugin-auth-session';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../../databases/contract/index.ts';
import { Place } from '../../place/contract/index.ts';
import { Accounts } from '../contract/index.ts';

const APP = 'connect';

const lastSignedIn = Layer.unwrap(
  Effect.gen(function* () {
    const databases = yield* Databases;
    return IDB.bind(browserAccountsTable, {
      database: databases.database('device'),
      mode: 'disposable',
    }).layer;
  }),
);

const inBrowser = Layer.unwrap(
  Effect.gen(function* () {
    const cache = Layer.succeedContext(yield* Layer.build(lastSignedIn));
    return accounts({ url: import.meta.env.VITE_AUTH_URL, cache, shell });
  }),
);

const onPhone = Layer.unwrap(
  Effect.gen(function* () {
    const storage = Layer.succeedContext(
      yield* Effect.context<
        StdTableService<typeof deviceAccountsTable.meta.logicalName>
      >(),
    );
    const sheet = yield* AuthSession.signInSheet(shell.id);
    return device({
      url: import.meta.env.VITE_AUTH_URL,
      app: APP,
      storage,
      sheet,
    });
  }),
).pipe(Layer.provide(AuthSession.layer));

const signedIn = Layer.unwrap(
  Effect.map(
    Place,
    ({
      phone,
    }): Layer.Layer<
      Layer.Success<typeof inBrowser>,
      never,
      Layer.Services<typeof inBrowser> | Layer.Services<typeof onPhone>
    > => (phone === null ? inBrowser : onPhone),
  ),
);

export const accountsLayer = Layer.effect(
  Accounts,
  Effect.gen(function* () {
    return yield* SignedInAccounts;
  }),
).pipe(Layer.provideMerge(signedIn));
