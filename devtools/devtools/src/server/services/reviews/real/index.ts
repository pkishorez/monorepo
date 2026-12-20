import { Effect, Layer } from 'effect';
import { Database } from '@kestack/cli-platform';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';

import { devtoolsTable, markIdOf } from '../../../db/index.js';
import { ReviewsFailed } from '../../../rpc/contract/index.js';
import { Reviews } from '../contract/index.js';
import type { Marked } from '../contract/index.js';

const FILE = 'devtools.db';

const BATCH = 100;

const failed = (error: { readonly reason: { readonly _tag: string } }) =>
  new ReviewsFailed({
    message: `The review marks could not be read or written: ${error.reason._tag}.`,
  });

export const reviewsLayer = Layer.effect(Reviews)(
  Effect.gen(function* () {
    const database = yield* (yield* Database).open(FILE);
    const sqlite = SQLite.bind(devtoolsTable, { database, mode: 'persistent' });
    yield* sqlite.setup.pipe(Effect.orDie);
    const marks = devtoolsTable.entities.marks;
    const on = <A>(
      effect: Effect.Effect<
        A,
        { readonly reason: { readonly _tag: string } },
        Layer.Success<typeof sqlite.layer>
      >,
    ) => effect.pipe(Effect.provide(sqlite.layer), Effect.mapError(failed));
    const list = (
      project: string,
      source: string,
    ): Effect.Effect<ReadonlyArray<Marked>, ReviewsFailed> => {
      const from = (
        after: Marked | undefined,
      ): Effect.Effect<ReadonlyArray<Marked>, ReviewsFailed> =>
        on(
          marks.query(
            'primary',
            { pk: { project, source }, '>=': null },
            after === undefined ? {} : { after },
          ),
        ).pipe(
          Effect.flatMap(({ items, hasMore }) =>
            hasMore
              ? Effect.map(from(items.at(-1)), (rest) => [...items, ...rest])
              : Effect.succeed(items),
          ),
        );
      return from(undefined);
    };
    return {
      list,
      set: (project, source, given) =>
        Effect.gen(function* () {
          const known = new Set(
            (yield* list(project, source)).map(({ value }) => value.path),
          );
          const markedAt = Date.now();
          const ops = yield* on(
            Effect.forEach(given, ({ path, hash, reviewed }) => {
              const markId = markIdOf(project, source, path);
              return known.has(path)
                ? marks.tx.update(
                    { project, source, markId },
                    { hash, reviewed, markedAt },
                  )
                : marks.tx.insert({
                    markId,
                    project,
                    source,
                    path,
                    hash,
                    reviewed,
                    markedAt,
                  });
            }),
          );
          const written = yield* on(
            Effect.forEach(
              Array.from({ length: Math.ceil(ops.length / BATCH) }, (_, at) =>
                ops.slice(at * BATCH, (at + 1) * BATCH),
              ),
              (batch) => devtoolsTable.transact(batch),
            ),
          );
          return written.flat().filter((one): one is Marked => one !== null);
        }),
    };
  }),
);
