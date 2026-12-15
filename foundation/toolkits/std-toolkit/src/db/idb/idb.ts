import { Effect, Stream } from 'effect';
import { Migrations } from '../migrations/index.js';
import type { TableSource as SnapshotSource } from '../../snapshot/index.js';
import {
  ConditionFailure,
  contractLayer,
  OperationFailure,
} from '../std-table/index.js';
import {
  assertEntitiesComplete,
  StdTable,
  type StdTableMeta,
} from '../std-table/index.js';
import {
  captureTable,
  checkTableSnapshot,
  SetupRefused,
  type BackfillChoice,
  type StoredSnapshot,
  type TableMode,
} from '../std-table/index.js';
import {
  makeIDBDatabase,
  type IDBDatabaseConfig,
  type IDBConnection,
} from './shared/database/index.js';
import { databases, each, under } from './databases/index.js';
import { makeTableContract, wipeStore } from './table/index.js';
import { ensureIDBStore, reconcileIDBStore } from './shared/database/index.js';

export interface IDBConfig {
  readonly database: IDBConnection;
  readonly storeName?: string;
  /**
   * Ends the binding when it aborts.
   *
   * Nothing opens the database, or goes on preparing it, from then on: one
   * deleted after stays deleted.
   */
  readonly signal?: AbortSignal;
  /** Required: whether this store's data must survive every schema change. */
  readonly mode: TableMode;
  /**
   * What a disposable store does with a change that needs a backfill: rewrite
   * the stored rows' index keys (`reindex`, the default) or throw them away
   * (`wipe`).
   *
   * A persistent store always reindexes.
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
   * Prepares the store now instead of when it is first opened.
   *
   * For a page that chooses the moment, since an IndexedDB upgrade waits for
   * other tabs, or that handles a persistent store's `SetupRefused` itself.
   */
  readonly setup: Effect.Effect<void, OperationFailure | SetupRefused>;
}

const isReindexConflict = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'reason' in error &&
  (error.reason as { _tag?: string } | undefined)?._tag === 'ReindexConflict';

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

const baseTopology = {
  localSecondaryIndexes: {},
  globalSecondaryIndexes: {},
} as const;

const toSetupError = (cause: unknown): OperationFailure | SetupRefused =>
  cause instanceof SetupRefused || cause instanceof OperationFailure
    ? cause
    : new OperationFailure({ cause });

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
 * Binds a StdTable to one IndexedDB store.
 *
 * The store is prepared the first time the table opens the database.
 */
const bind = <Name extends string>(
  table: IDBTableSource<Name>,
  config: IDBConfig,
): IDBBinding<Name> => {
  const meta = table.meta;
  const storeName = config.storeName ?? meta.logicalName;
  const { signal } = config;
  const shared = config.database;
  const database: IDBConnection = signal
    ? {
        ...shared,
        open: async () => {
          signal.throwIfAborted();
          return shared.open();
        },
        existing: async () => {
          signal.throwIfAborted();
          return shared.existing();
        },
        setup: (name, indexes) => shared.setup(name, indexes, signal),
        upgrade: (upgrades) => shared.upgrade(upgrades, signal),
      }
    : shared;
  const preparing = prepareStore(table, { ...config, database }, storeName);
  let prepared: Promise<void> | undefined;
  const prepare = () =>
    (prepared ??= Effect.runPromise(preparing.pipe(Effect.orDie)).catch(
      (cause) => {
        prepared = undefined;
        throw cause;
      },
    ));
  const connection: IDBConnection = {
    ...database,
    open: async () => {
      await prepare();
      return database.open();
    },
    existing: async () => {
      await prepare();
      return database.existing();
    },
  };
  return {
    storeName,
    layer: contractLayer(
      meta.logicalName,
      makeTableContract(connection, meta, storeName),
    ),
    setup: preparing,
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
