import { Effect, Layer } from 'effect';
import { deviceAccountsTable } from '@kestack/auth-toolkit/client/device';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { Databases } from '../contract/index.ts';

const store = Layer.unwrap(
  Effect.map(Databases, (databases) =>
    IdbStore.make({ name: databases.nameOf('replica') }),
  ),
);

const signIns = Layer.unwrap(
  Effect.map(
    Databases,
    (databases) =>
      IDB.bind(deviceAccountsTable, {
        database: databases.database('device'),
        mode: 'persistent',
      }).layer,
  ),
);

export const databasesLayer = Layer.merge(store, signIns).pipe(
  Layer.provideMerge(IDB.under(Databases, 'connect', { tidy: true })),
);
