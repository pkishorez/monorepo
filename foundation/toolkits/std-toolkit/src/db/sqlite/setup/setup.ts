import { Effect } from 'effect';
import type { PhysicalTable } from '../../migrations/index.js';
import {
  conditionFailed,
  OperationFailure,
  type StdTableContract,
  type TableDefinition,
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
  guard: Parameters<PhysicalTable['wipe']>[0],
) =>
  database
    .transaction([
      Statement.entityGuard(tableName, guard.entity, guard.updated),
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

export const openSQLiteTable = (
  database: SQLiteDriver,
  table: SQLiteTable,
  tableName: string,
): Effect.Effect<PhysicalTable, OperationFailure> =>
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
    return {
      contract: makeTableContract(database, table, tableName),
      snapshot: contract,
      reconcile: Effect.suspend(() =>
        samePrimary(currentPrimary(), table.primary)
          ? reconcileSQLiteTable(database, table, tableName)
          : refuseOtherPrimary(tableName, currentPrimary(), table.primary),
      ),
      wipe: (guard) =>
        wipeTable(database, table, tableName, guard).pipe(
          Effect.tap(() => Effect.sync(() => recreatedUnder(table.primary))),
        ),
    };
  });
