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

const tidy = Layer.effectDiscard(
  Effect.forkScoped(
    Layer.build(IDB.under(Databases, 'connect', { tidy: true })).pipe(
      Effect.scoped,
      Effect.ignore,
    ),
  ),
);

export const databasesLayer = Layer.mergeAll(store, signIns, tidy).pipe(
  Layer.provideMerge(IDB.under(Databases, 'connect')),
);
