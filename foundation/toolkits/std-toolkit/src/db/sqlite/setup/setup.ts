import { Effect } from 'effect';
import type { TableSnapshot } from '../../../snapshot/index.js';
import { Migrations } from '../../migrations/index.js';
import {
  SnapshotEntities,
  type TableDefinition,
} from '../../std-table/index.js';
import {
  ConditionFailure,
  conditionFailed,
  OperationFailure,
  type StdTableContract,
} from '../../std-table/index.js';
import {
  checkTableSnapshot,
  type SetupRefused,
  type StoredSnapshot,
  type TableMode,
} from '../../std-table/index.js';
import {
  SQLiteChangesMismatch,
  type SQLiteDriver,
} from '../shared/database/index.js';
import { Statement } from '../shared/statement/index.js';
import { makeTableContract } from '../shared/table/index.js';
import {
  invalidBaseColumns,
  numberValue,
  reconcileSQLiteTopology,
  validateSQLiteTopology,
} from './topology.js';

type SQLiteTable = Pick<
  TableDefinition,
  'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

type Primary = SQLiteTable['primary'];

const failed = (cause: unknown) =>
  cause instanceof OperationFailure ? cause : new OperationFailure({ cause });

export const ensureSQLiteTable = (
  database: SQLiteDriver,
  table: SQLiteTable,
  tableName: string,
) =>
  database
    .run(Statement.createTable(tableName, table).sql)
    .pipe(Effect.asVoid, Effect.mapError(failed));

export const reconcileSQLiteTable = (
  database: SQLiteDriver,
  table: SQLiteTable,
  tableName: string,
) =>
  reconcileSQLiteTopology(database, table, tableName).pipe(
    Effect.mapError(failed),
  );

const physicalPrimary = (database: SQLiteDriver, tableName: string) =>
  Effect.gen(function* () {
    const columns = yield* database.all(Statement.tableInfo(tableName).sql);
    const at = (position: number) =>
      columns.find((column) => numberValue(column.pk) === position)?.name;
    const [pk, sk, extra] = [at(1), at(2), at(3)];
    if (typeof pk !== 'string' || typeof sk !== 'string' || extra !== undefined)
      return yield* Effect.fail(
        new Error(
          `SQLite table "${tableName}" has an incompatible primary index`,
        ),
      );
    const primary: Primary = { pk, sk };
    const invalid = invalidBaseColumns({ primary }, columns);
    if (invalid.length > 0)
      return yield* Effect.fail(
        new Error(
          `SQLite table "${tableName}" has an incompatible base schema: ${invalid.join(', ')}`,
        ),
      );
    return primary;
  }).pipe(Effect.mapError(failed));

const baseTopology = (primary: Primary): SQLiteTable => ({
  primary,
  localSecondaryIndexes: {},
  globalSecondaryIndexes: {},
});

const checkContract = (
  database: SQLiteDriver,
  tableName: string,
  primary: Primary,
) => {
  let physical = primary;
  let current = makeTableContract(database, baseTopology(primary), tableName);
  const contract: StdTableContract = {
    getItem: (key, options) => current.getItem(key, options),
    queryItems: (request) => current.queryItems(request),
    scanItems: (request) => current.scanItems(request),
    writeItem: (put) => current.writeItem(put),
    transactWriteItems: (items) => current.transactWriteItems(items),
    hardDeleteItem: (key) => current.hardDeleteItem(key),
    hardDeleteEntityItems: (entity) => current.hardDeleteEntityItems(entity),
    hardDeleteAllItems: () => current.hardDeleteAllItems(),
  };
  const recreatedUnder = (next: Primary) => {
    physical = next;
    current = makeTableContract(database, baseTopology(next), tableName);
  };
  return { contract, recreatedUnder, currentPrimary: () => physical };
};

const wipeTable = (
  database: SQLiteDriver,
  table: SQLiteTable,
  tableName: string,
  stored: StoredSnapshot,
) =>
  database
    .transaction([
      Statement.entityGuard(
        tableName,
        SnapshotEntities.snapshot.name,
        stored.snapshot?.meta._u,
      ),
      Statement.dropTable(tableName),
      Statement.createTable(tableName, table),
    ])
    .pipe(
      Effect.mapError((cause) =>
        cause instanceof SQLiteChangesMismatch
          ? conditionFailed()
          : failed(cause),
      ),
    );

const hasRows = (database: SQLiteDriver, tableName: string) => {
  const statement = Statement.hasRows(tableName);
  return database.all(statement.sql, statement.parameters).pipe(
    Effect.map((rows) => rows.length > 0),
    Effect.mapError(failed),
  );
};

const samePrimary = (left: Primary, right: Primary) =>
  left.pk === right.pk && left.sk === right.sk;

const refuseOtherPrimary = (
  tableName: string,
  physical: Primary,
  code: Primary,
) =>
  Effect.fail(
    failed(
      new Error(
        `SQLite table "${tableName}" has the primary key (${physical.pk}, ${physical.sk}), not the code's (${code.pk}, ${code.sk}), and SQLite cannot change it in place. Nothing was changed. Declare the primary key the table has, or move its data to a new table.`,
      ),
    ),
  );

export const setUpSQLiteTable = (
  database: SQLiteDriver,
  table: SQLiteTable,
  tableName: string,
  snapshot: TableSnapshot,
  mode: TableMode,
): Effect.Effect<void, OperationFailure | SetupRefused> =>
  Effect.gen(function* () {
    yield* ensureSQLiteTable(database, table, tableName);
    const primary = yield* physicalPrimary(database, tableName);
    if (samePrimary(primary, table.primary))
      yield* validateSQLiteTopology(database, table, tableName).pipe(
        Effect.mapError(failed),
      );
    const { contract, recreatedUnder, currentPrimary } = checkContract(
      database,
      tableName,
      primary,
    );
    yield* Migrations.sqlite({ database, tableName, contract });
    yield* checkTableSnapshot({
      contract,
      snapshot,
      mode,
      localIndexOrder: Object.keys(table.localSecondaryIndexes),
      hasRows: hasRows(database, tableName),
      wipe: (stored) =>
        wipeTable(database, table, tableName, stored).pipe(
          Effect.tap(() => Effect.sync(() => recreatedUnder(table.primary))),
        ),
      prepare: () =>
        samePrimary(currentPrimary(), table.primary)
          ? Effect.void
          : refuseOtherPrimary(tableName, currentPrimary(), table.primary),
    }).pipe(
      Effect.mapError((cause) =>
        cause instanceof ConditionFailure
          ? failed(
              new Error(
                `SQLite setup for table "${tableName}" kept racing another setup`,
              ),
            )
          : cause,
      ),
    );
    yield* reconcileSQLiteTable(database, table, tableName);
  });
