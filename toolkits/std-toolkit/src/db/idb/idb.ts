import { Effect, Stream } from 'effect';
import { Migrations } from '../../migrations/index.js';
import type { TableSource as SnapshotSource } from '../../snapshot/index.js';
import {
  ConditionFailure,
  contractLayer,
  OperationFailure,
} from '../std-table/contract/index.js';
import {
  assertEntitiesComplete,
  StdTable,
  type StdTableMeta,
} from '../std-table/table/index.js';
import {
  captureTable,
  checkTableSnapshot,
  SetupRefused,
  type BackfillChoice,
  type StoredSnapshot,
  type TableMode,
} from '../table-snapshot/index.js';
import {
  makeIDBDatabase,
  type IDBDatabaseConfig,
  type IDBConnection,
} from './database/index.js';
import { databases, each, under } from './databases/index.js';
import { makeTableContract, wipeStore } from './table/index.js';
import { ensureIDBStore, reconcileIDBStore } from './upgrade/index.js';

export interface IDBConfig {
  readonly database: IDBConnection;
  readonly storeName?: string;
  /** Required: whether this store's data must survive every schema change. */
  readonly mode: TableMode;
  /**
   * What a disposable store does with a change that needs a backfill:
   * rewrite the stored rows' index keys (`reindex`, the default) or throw
   * them away (`wipe`). A persistent store always reindexes.
   */
  readonly onBackfill?: BackfillChoice;
}

/** What `IDB.bind` needs of a StdTable: its metadata (topology and entities). */
export interface IDBTableSource<Name extends string> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
    | 'entities'
  >;
}

export interface IDBBinding<Name extends string> {
  readonly storeName: string;
  /** Prepares the store the first time the table opens the connection. */
  readonly layer: ReturnType<typeof contractLayer<Name>>;
  /**
   * Prepares the store now instead of on first open. Useful when a page
   * wants the version change to happen at a moment it controls, since
   * IndexedDB upgrades block on other tabs, or wants to handle a persistent
   * store's `SetupRefused` itself.
   */
  readonly setup: Effect.Effect<void, OperationFailure | SetupRefused>;
}

const isReindexConflict = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'reason' in error &&
  (error.reason as { _tag?: string } | undefined)?._tag === 'ReindexConflict';

// A row another tab wrote meanwhile fails with a conflict. That tab may run
// an older definition, so the row is read again on the next pass rather than
// trusted to carry the new keys.
const PASSES = 5;

const reindexAll = <Name extends string>(
  table: IDBTableSource<Name>,
  connection: IDBConnection,
  storeName: string,
) =>
  Effect.gen(function* () {
    for (let pass = 1; ; pass++) {
      let conflicts = 0;
      yield* Stream.runForEach(StdTable.scan(table), (item) =>
        StdTable.drift(table, item).pipe(
          Effect.flatMap(({ drifted, currentForm }) =>
            drifted ? StdTable.reindex(table, currentForm) : Effect.void,
          ),
          Effect.catchIf(isReindexConflict, () =>
            Effect.sync(() => void conflicts++),
          ),
        ),
      );
      if (conflicts === 0) return;
      if (pass === PASSES)
        return yield* Effect.fail(
          new Error(
            `IndexedDB Store "${storeName}" kept changing while it was reindexed`,
          ),
        );
    }
  }).pipe(
    Effect.provide(
      contractLayer(
        table.meta.logicalName,
        makeTableContract(connection, table.meta, storeName),
      ),
    ),
  );

// The internal entities have no secondary keys, so the check reads and
// writes through the store's primary key alone.
const baseTopology = {
  localSecondaryIndexes: {},
  globalSecondaryIndexes: {},
} as const;

const toSetupError = (cause: unknown): OperationFailure | SetupRefused =>
  cause instanceof SetupRefused || cause instanceof OperationFailure
    ? cause
    : new OperationFailure({ cause });

/**
 * Prepares the store under the snapshot it keeps in its own internal
 * entities (ADR 0020), in this order:
 *
 * 1. Runs the registered migrations, and creates the store with its indexes
 *    when it is missing, in one version change; an existing store is only
 *    checked, and its indexes are left as they are.
 * 2. Checks the stored snapshot against the code's. A refusal changes
 *    nothing. A disposable store's wipe deletes its rows in one transaction
 *    that holds only while `__snapshot` is still the one read.
 * 3. Adds or replaces the indexes the topology declares, and reindexes the
 *    stored rows when a change needs a backfill: a persistent store always
 *    does, a disposable one as `onBackfill` chooses, and throws its rows away
 *    if they cannot be reindexed.
 * 4. Writes the changed snapshot items, last, so a setup stopped before then
 *    reindexes again on its next run.
 *
 * Index changes wait for step 3, so a refused change leaves the store, its
 * indexes and its rows as they were. Another tab setting up the same store
 * at once makes a write's or a wipe's condition fail, and the check starts
 * over from what that tab recorded.
 */
const prepareStore = <Name extends string>(
  table: IDBTableSource<Name>,
  config: IDBConfig,
  storeName: string,
): Effect.Effect<void, OperationFailure | SetupRefused> =>
  Effect.gen(function* () {
    assertEntitiesComplete(table);
    const meta = table.meta;
    const connection = config.database;
    const snapshot = captureTable(table as unknown as SnapshotSource);
    const upgrades = yield* Migrations.idb({ storeName });
    yield* ensureIDBStore(connection, meta, storeName, upgrades);
    const wipe = (stored: StoredSnapshot) =>
      wipeStore(connection, storeName, stored.snapshot?.meta._u);
    yield* checkTableSnapshot<unknown>({
      contract: makeTableContract(connection, baseTopology, storeName),
      snapshot,
      mode: config.mode,
      localIndexOrder: Object.keys(meta.localSecondaryIndexes),
      backfill:
        config.mode === 'persistent'
          ? 'reindex'
          : (config.onBackfill ?? 'reindex'),
      wipe,
      prepare: (plan, stored) =>
        Effect.gen(function* () {
          yield* reconcileIDBStore(connection, meta, storeName);
          if (plan.kind !== 'apply' || plan.backfill.length === 0) return;
          const reindexed = reindexAll(table, connection, storeName);
          if (config.mode === 'persistent') return yield* reindexed;
          // Disposable rows that cannot be reindexed are thrown away instead.
          const result = yield* Effect.result(reindexed);
          if (result._tag === 'Failure') {
            yield* Effect.logWarning(
              `std-toolkit: wiped disposable IndexedDB store "${storeName}": its rows could not be reindexed`,
            );
            yield* wipe(stored);
          }
        }),
    }).pipe(
      Effect.mapError((cause) =>
        cause instanceof ConditionFailure
          ? new OperationFailure({
              cause: new Error(
                `IndexedDB setup for Store "${storeName}" kept racing another tab`,
              ),
            })
          : cause,
      ),
    );
  }).pipe(Effect.mapError(toSetupError));

/**
 * Binds a StdTable to one IndexedDB store. Its layer prepares the store under
 * the snapshot it keeps the first time the table opens the connection, which
 * is how IndexedDB itself works: schema lives in the open request.
 */
const bind = <Name extends string>(
  table: IDBTableSource<Name>,
  config: IDBConfig,
): IDBBinding<Name> => {
  const meta = table.meta;
  const storeName = config.storeName ?? meta.logicalName;
  let prepared: Promise<void> | undefined;
  const prepare = () =>
    (prepared ??= Effect.runPromise(
      prepareStore(table, config, storeName).pipe(Effect.orDie),
    ).catch((cause) => {
      prepared = undefined;
      throw cause;
    }));
  const connection: IDBConnection = {
    ...config.database,
    open: async () => {
      await prepare();
      return config.database.open();
    },
  };
  return {
    storeName,
    layer: contractLayer(
      meta.logicalName,
      makeTableContract(connection, meta, storeName),
    ),
    setup: Effect.suspend(() => prepareStore(table, config, storeName)),
  };
};

export const IDB = {
  bind,
  database: makeIDBDatabase,
  databases,
  each,
  under,
} as const;

export type { IDBDatabaseConfig, IDBConnection };
