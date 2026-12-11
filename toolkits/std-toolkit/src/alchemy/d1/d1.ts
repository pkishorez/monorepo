import { Effect, Semaphore } from 'effect';
import { isResolved, Resource, RuntimeContext } from 'alchemy';
import * as Provider from 'alchemy/Provider';
import * as Cloudflare from '@alchemy.run/cloudflare';
import {
  SQLite,
  type SQLiteDriver,
  type TableMode,
} from '../../db/sqlite/index.js';
import { makeD1SQLite } from '../../db/sqlite/drivers/d1/index.js';
import { assertEntitiesComplete } from '../../db/index.js';
import { TableSnapshot } from '../../snapshot/index.js';
import type { TableSource } from '../../snapshot/index.js';
import type { Providers } from '../shared/collection/index.js';

interface D1TableOptions {
  readonly table: TableSource;
  readonly database: Cloudflare.D1.Database;
  readonly tableName?: string;
  readonly mode: TableMode;
}

interface D1TableProps {
  readonly databaseId: string;
  readonly tableName: string;
  readonly mode: TableMode;
  readonly snapshot: unknown;
  readonly localIndexOrder: readonly string[];
}

export type D1Table = Resource<
  'StdToolkit.D1.Table',
  D1TableProps,
  D1TableProps,
  never,
  Providers
>;

export const D1Table = Resource<D1Table>('StdToolkit.D1.Table');

const topologyFromSnapshot = (
  snapshot: TableSnapshot,
  localIndexOrder: readonly string[],
) => ({
  logicalName: snapshot.logicalName,
  primary: snapshot.topology.primary,
  localSecondaryIndexes: Object.fromEntries(
    [...snapshot.topology.localSecondaryIndexes]
      .sort(
        (left, right) =>
          localIndexOrder.indexOf(left.name) -
          localIndexOrder.indexOf(right.name),
      )
      .map((index) => [index.name, { ...index, kind: 'lsi' as const }]),
  ),
  globalSecondaryIndexes: Object.fromEntries(
    snapshot.topology.globalSecondaryIndexes.map((index) => [
      index.name,
      { ...index, kind: 'gsi' as const },
    ]),
  ),
});

export const setUpD1Table = <R>(
  props: D1TableProps,
  database: Effect.Effect<SQLiteDriver, never, R>,
) =>
  Effect.gen(function* () {
    const snapshot = yield* TableSnapshot.parse(props.snapshot);
    yield* SQLite.setUpFromSnapshot(
      topologyFromSnapshot(snapshot, props.localIndexOrder),
      props.snapshot,
      {
        database: yield* database,
        tableName: props.tableName,
        mode: props.mode,
      },
    );
    return props;
  });

const oneAtATime = (driver: SQLiteDriver): SQLiteDriver => {
  const semaphore = Semaphore.makeUnsafe(1);
  return {
    run: (sql, parameters) => semaphore.withPermit(driver.run(sql, parameters)),
    all: (sql, parameters) => semaphore.withPermit(driver.all(sql, parameters)),
    transaction: (statements) =>
      semaphore.withPermit(driver.transaction(statements)),
  };
};

const openD1 = (databaseId: string) =>
  Effect.gen(function* () {
    const database = {
      databaseId: Effect.succeed(Effect.succeed(databaseId)),
    } as unknown as Cloudflare.D1.Database;
    const query = yield* Cloudflare.D1.QueryDatabase(database);
    return oneAtATime(makeD1SQLite({ database: yield* query.raw }));
  }).pipe(
    Effect.provide(Cloudflare.D1.QueryDatabaseLocal),
    Effect.provide(RuntimeContext.phantom),
  );

export const D1TableProvider = () =>
  Provider.succeed(D1Table, {
    diff: ({ olds: previous, news: current }) =>
      Effect.succeed(
        !isResolved(current)
          ? undefined
          : JSON.stringify(previous) !== JSON.stringify(current)
            ? { action: 'update' as const }
            : { action: 'noop' as const },
      ),
    reconcile: ({ news: current }) =>
      setUpD1Table(current, openD1(current.databaseId)),
    delete: () => Effect.void,
    read: ({ output }) => Effect.succeed(output),
  });

/**
 * Creates or updates the table in D1 at deploy, running SQLite setup against
 * the database with the table's serialized snapshot: the table checks the
 * snapshot it keeps in its own internal entities, so setup refuses a
 * persistent table's breaking change, with nothing changed, and wipes a
 * disposable one's.
 */
const table = (id: string, options: D1TableOptions) =>
  Effect.gen(function* () {
    assertEntitiesComplete(options.table);
    const source = 'meta' in options.table ? options.table.meta : options.table;
    const snapshot = yield* TableSnapshot.serialize(
      TableSnapshot.capture(options.table),
    ).pipe(Effect.orDie);
    return yield* D1Table(id, {
      databaseId: options.database.databaseId,
      tableName: options.tableName ?? source.logicalName,
      mode: options.mode,
      snapshot,
      localIndexOrder: Object.keys(source.localSecondaryIndexes),
    });
  });

export const D1 = { table } as const;
