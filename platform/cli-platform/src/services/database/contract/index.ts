import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type { SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';

export class DatabaseFailed extends Data.TaggedError('DatabaseFailed')<{
  readonly name: string;
  readonly message: string;
}> {}

export class Database extends Context.Service<Database, DatabaseShape>()(
  'CliPlatform/service/Database',
) {}

export interface DatabaseShape {
  readonly open: (
    name: string,
  ) => Effect.Effect<SQLiteDriver, DatabaseFailed, Scope.Scope>;
}
