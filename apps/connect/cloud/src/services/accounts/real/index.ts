import { Effect, Layer } from 'effect';
import { Accounts as SignedInAccounts } from '@kestack/auth-toolkit/client';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../../databases/contract/index.ts';
import { Accounts } from '../contract/index.ts';

const lastSignedIn = Layer.unwrap(
  Effect.gen(function* () {
    const databases = yield* Databases;
    return IDB.bind(browserAccountsTable, {
      database: databases.database('device'),
      mode: 'disposable',
    }).layer;
  }),
);

export const accountsLayer = Layer.effect(
  Accounts,
  Effect.gen(function* () {
    return yield* SignedInAccounts;
  }),
).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.gen(function* () {
        const cache = Layer.succeedContext(yield* Layer.build(lastSignedIn));
        return browser({ url: import.meta.env.VITE_AUTH_URL, cache });
      }),
    ),
  ),
);
