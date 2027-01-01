import * as Cloudflare from '@alchemy.run/cloudflare';
import { Action, RuntimeContext } from 'alchemy';
import { Effect, Schedule, Semaphore } from 'effect';
import type { Migrations, TableMode } from '../../db/index.js';
import { D1SQLite } from '../../db/sqlite/drivers/d1/index.js';
import { SQLite, type SQLiteDriver } from '../../db/sqlite/index.js';
import { versionsOf, type SerializedVersion } from '../shared/input/index.js';

export interface D1SetupConfig {
  readonly database: Cloudflare.D1.Database;
  /** The physical table's name. */
  readonly tableName: string;
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
}

interface D1SetupInput {
  readonly databaseId: string;
  readonly tableName: string;
  readonly mode: TableMode;
  readonly versions: readonly SerializedVersion[];
}

const oneAtATime = (driver: SQLiteDriver): SQLiteDriver => {
  const semaphore = Semaphore.makeUnsafe(1);
  return {
    run: (sql, parameters) => semaphore.withPermit(driver.run(sql, parameters)),
    all: (sql, parameters) => semaphore.withPermit(driver.all(sql, parameters)),
    transaction: (statements) =>
      semaphore.withPermit(driver.transaction(statements)),
  };
};

const isLocalGateway = (failure: unknown): boolean =>
  typeof failure === 'object' &&
  failure !== null &&
  (('_tag' in failure && failure._tag === 'LocalD1QueryError') ||
    ('cause' in failure && isLocalGateway(failure.cause)));

const throughLocalRestarts = Effect.retry({
  while: isLocalGateway,
  schedule: Schedule.spaced('500 millis'),
  times: 10,
});

const openD1 = (databaseId: string) =>
  Effect.gen(function* () {
    const database = {
      databaseId: Effect.succeed(Effect.succeed(databaseId)),
    } as unknown as Cloudflare.D1.Database;
    const query = yield* Cloudflare.D1.QueryDatabase(database);
    return oneAtATime(D1SQLite.database({ database: yield* query.raw }));
  }).pipe(
    Effect.provide(Cloudflare.D1.QueryDatabaseLocal),
    Effect.provide(RuntimeContext.phantom),
  );

/**
 * Prepares a table in D1 at deploy: makes it when it is missing, moves an
 * older version up through the migrations, and reindexes.
 *
 * A persistent table is never wiped, and a refusal fails the deploy with
 * nothing changed. `id` is Alchemy's name for the table. Give the Worker the
 * `tableName` it gives back: then the Worker deploys only once the table is
 * ready.
 */
const setup = (id: string, migrations: Migrations, config: D1SetupConfig) =>
  Effect.gen(function* () {
    const run = Action('StdToolkit.D1.Setup', (input: D1SetupInput) =>
      Effect.gen(function* () {
        const database = yield* openD1(input.databaseId);
        yield* SQLite.setup(migrations, { ...input, database });
        return { tableName: input.tableName };
      }).pipe(throughLocalRestarts),
    );
    return yield* run(`${id}Setup`, {
      databaseId: config.database.databaseId,
      tableName: config.tableName,
      mode: config.mode,
      versions: yield* versionsOf(migrations),
    });
  });

export const D1 = { setup } as const;
