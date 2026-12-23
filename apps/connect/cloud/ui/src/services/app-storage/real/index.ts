import { Effect, Layer } from 'effect';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { AppStorage, NotCleared } from '../contract/index.ts';
import type { Owner } from '../contract/index.ts';

const storage = ({ account, app }: Owner) =>
  ReplicaIdb.layer({
    prefix: ['connect-app', account, app].map(encodeURIComponent).join('/'),
  });

export const idbAppStorageLayer = Layer.succeed(AppStorage)({
  storage,
  clear: (owner) =>
    Effect.flatMap(ReplicaStorage, ({ remove }) => remove('')).pipe(
      Effect.provide(storage(owner)),
      Effect.mapError(({ message }) => new NotCleared({ message })),
    ),
});
