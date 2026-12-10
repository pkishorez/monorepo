import { Effect, Layer } from 'effect';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { Databases } from '../contract/index.ts';

const store = Layer.unwrap(
  Effect.map(Databases, (databases) =>
    IdbStore.make({ name: databases.nameOf('replica') }),
  ),
);

export const databasesLayer = store.pipe(
  Layer.provideMerge(IDB.under(Databases, 'connect', { tidy: true })),
);
