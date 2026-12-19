import { DatabaseSync } from 'node:sqlite';
import { Duration, Effect, Layer } from 'effect';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { messageOf } from '../../../shared/index.ts';
import { Folder } from '../../folder/contract/index.ts';
import { Database, DatabaseFailed } from '../contract/index.ts';

const WAIT_FOR_A_LOCK = Duration.seconds(5);

const opened = (path: string) => {
  const database = new DatabaseSync(path, {
    timeout: Duration.toMillis(WAIT_FOR_A_LOCK),
  });
  try {
    database.exec('PRAGMA journal_mode = WAL');
    return database;
  } catch (cause) {
    database.close();
    throw cause;
  }
};

export const databaseLayer = Layer.effect(Database)(
  Effect.map(Folder, (folder) => ({
    open: (name) =>
      Effect.acquireRelease(
        Effect.flatMap(folder.path(name), (path) =>
          Effect.try(() => opened(path)),
        ),
        (database) => Effect.sync(() => database.close()),
      ).pipe(
        Effect.map((database) => makeNodeSQLite({ database })),
        Effect.mapError(
          (cause) =>
            new DatabaseFailed({
              name,
              message: `Could not open ${name}: ${messageOf(cause)}`,
            }),
        ),
      ),
  })),
);
