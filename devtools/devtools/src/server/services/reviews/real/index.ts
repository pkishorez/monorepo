import { Effect, Layer } from 'effect';
import { Database } from '@kestack/cli-platform';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';

import { devtoolsTable, markIdOf } from '../../../db/index.js';
import { ReviewsFailed } from '../../../rpc/contract/index.js';
import { Reviews } from '../contract/index.js';
import type { Marked } from '../contract/index.js';

const FILE = 'devtools.db';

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
    return {
      list: (project, source) => {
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
      },
      set: (project, source, given) =>
        on(
          Effect.forEach(given, ({ path, hash, reviewed }) => {
            const markId = markIdOf(project, source, path);
            const markedAt = Date.now();
            return marks
              .insert({
                markId,
                project,
                source,
                path,
                hash,
                reviewed,
                markedAt,
              })
              .pipe(
                Effect.catchIf(
                  (error) => error.reason._tag === 'ItemAlreadyExists',
                  () =>
                    marks.getAndUpdate(
                      { project, source, markId },
                      { hash, reviewed, markedAt },
                    ),
                ),
              );
          }),
        ),
    };
  }),
);
