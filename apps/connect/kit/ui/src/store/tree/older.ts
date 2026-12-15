import { Effect, Layer } from 'effect';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import { ReplicaOpfs } from '@kestack/replica-toolkit/opfs';
import { pick, PickedRows } from '../../shared/index.js';

const OLDER = /^connect-plugin:account:(.+):replica\/connect$/;

const PICKED = `SELECT data FROM "connect" WHERE _e = 'Picked' AND _d = 0`;

const computerOf = (row: Readonly<Record<string, unknown>> | undefined) =>
  row === undefined
    ? undefined
    : (JSON.parse(String(row['data'])) as { readonly computer?: string })
        .computer;

export const movePicked = (pool: SQLitePool) =>
  Effect.gen(function* () {
    for (const file of yield* pool.files) {
      const account = OLDER.exec(file)?.[1];
      if (account === undefined) continue;
      const [row] = yield* pool
        .driver(file)
        .all(PICKED)
        .pipe(Effect.orElseSucceed(() => []));
      const computer = computerOf(row);
      if (computer === undefined) continue;
      yield* pick(computer).pipe(
        Effect.provide(
          PickedRows.layer.pipe(
            Layer.provide(ReplicaOpfs.layer({ prefix: account, pool })),
          ),
        ),
      );
    }
  });
