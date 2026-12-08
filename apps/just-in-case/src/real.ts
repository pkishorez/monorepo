import { Effect, Layer } from 'effect';
import {
  browser,
  browserAccountsTable,
} from '@kestack/auth-toolkit/client/browser';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { geolocationLayer } from './services/geolocation/real/index.ts';
import { timeLayer } from './services/time/real/index.ts';
import { vaultLayer } from './services/vault/real/index.ts';

/*
 * The browser's Layer when the app runs for real: Accounts from the Auth
 * Worker, whose `VITE_AUTH_URL` Alchemy sets and Vite inlines; the Vault
 * over the Vault Worker; the device's clock and location; and the letters
 * kept on the device in IndexedDB, as the Accounts last seen are. Each is opened only
 * once the Layer is built, in the browser: a build runs this module too.
 */

const DATABASE = 'just-in-case';

const remembered = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.bind(browserAccountsTable, {
        database: IDB.database({ databaseName: DATABASE }),
        mode: 'disposable',
      }).layer,
  ),
);

const replicas = Layer.unwrap(
  Effect.sync(() => IdbStore.make({ name: DATABASE })),
);

export const layer = Layer.mergeAll(
  vaultLayer,
  timeLayer,
  geolocationLayer,
  replicas,
).pipe(
  Layer.provideMerge(
    Layer.unwrap(
      Effect.sync(() =>
        browser({ url: import.meta.env.VITE_AUTH_URL, cache: remembered }),
      ),
    ),
  ),
);
