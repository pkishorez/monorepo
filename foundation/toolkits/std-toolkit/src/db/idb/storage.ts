import { Effect } from 'effect';
import { Migrations } from '../migrations/index.js';
import { OperationFailure, type TableStorage } from '../std-table/index.js';
import {
  ensureIDBStore,
  reconcileIDBStore,
  type IDBConnection,
} from './shared/database/index.js';
import { makeTableContract, wipeStore } from './table/index.js';

const failure = (cause: unknown) =>
  cause instanceof OperationFailure ? cause : new OperationFailure({ cause });

/** Physical stores in one owner's dedicated database. */
export const storage = ({
  database,
}: {
  readonly database: IDBConnection;
}): TableStorage => ({
  open: (layout) =>
    Effect.gen(function* () {
      const storeName = layout.logicalName;
      const upgrades = yield* Migrations.idb({ storeName });
      yield* ensureIDBStore(database, layout, storeName, upgrades).pipe(
        Effect.mapError(failure),
      );
      return {
        contract: makeTableContract(database, layout, storeName),
        snapshot: makeTableContract(
          database,
          { localSecondaryIndexes: {}, globalSecondaryIndexes: {} },
          storeName,
        ),
        reconcile: reconcileIDBStore(database, layout, storeName).pipe(
          Effect.mapError(failure),
        ),
        wipe: (expected: string | undefined) =>
          wipeStore(database, storeName, expected),
      };
    }),
});
