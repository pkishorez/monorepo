import { Effect, Layer } from 'effect';
import { deviceAccountsTable } from '@kestack/auth-toolkit/client/device';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../contract/index.ts';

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

const databasesNoLongerKept = Layer.effectDiscard(
  Effect.forkScoped(
    Layer.build(IDB.under(Databases, 'connect', { tidy: true })).pipe(
      Effect.scoped,
      Effect.ignore,
    ),
  ),
);

export const databasesLayer = Layer.merge(signIns, databasesNoLongerKept).pipe(
  Layer.provideMerge(IDB.under(Databases, 'connect')),
);
