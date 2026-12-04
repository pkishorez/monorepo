import { Effect, Layer } from 'effect';
import { Accounts as SignedInAccounts } from '@kestack/auth-toolkit/client';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Accounts } from '../contract/index.ts';

const lastSignedIn = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.bind(browserAccountsTable, {
        database: IDB.database({ databaseName: 'connect:accounts' }),
        mode: 'disposable',
      }).layer,
  ),
);

export const accountsLayer = Layer.effect(
  Accounts,
  Effect.gen(function* () {
    return yield* SignedInAccounts;
  }),
).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.sync(() =>
        browser({ url: import.meta.env.VITE_AUTH_URL, cache: lastSignedIn }),
      ),
    ),
  ),
);
