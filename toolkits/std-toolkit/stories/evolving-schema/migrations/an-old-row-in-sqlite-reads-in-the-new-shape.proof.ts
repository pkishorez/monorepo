import { Effect, Schema, Stream } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const TaskV1 = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  dueAt: Schema.NullOr(Schema.String),
}).build();
// v2 turns the stored ISO string into a Date in code; storage keeps a string.
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  dueAt: Schema.NullOr(Schema.String),
})
  .evolve(
    'v2',
    { dueAt: null, due: Schema.NullOr(Schema.DateFromString) },
    ({ dueAt, ...v1 }) => ({
      ...v1,
      due: dueAt === null ? null : new Date(dueAt),
    }),
  )
  .build();

const lastRelease = StdTable.define('board').primary('pk', 'sk').build();
const oldTask = lastRelease
  .entity(TaskV1)
  .primary({ pk: ['boardId'] })
  .build();
const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
const table = StdTable.define('board').primary('pk', 'sk').build();
const task = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const App = StdTable.make(table, { tasks: task });

const key = { boardId: 'work', taskId: 't1' };

export default Proof.make({
  title: 'An old row in SQLite reads in the new shape and is saved back in it',
  description:
    'The same migration on a real database: node:sqlite through the shipped driver.',
  critical: true,
  prepare: Effect.gen(function* () {
    const database = makeNodeSQLite({ path: ':memory:' });
    yield* Effect.addFinalizer(() => Effect.sync(() => database.close?.()));
    const db = SQLite.bind(App, { database, mode: 'persistent' });
    yield* db.setup;
    // Both releases open the same database.
    const lastReleaseDb = SQLite.bind(LastRelease, {
      database,
      mode: 'persistent',
    });
    yield* LastRelease.entities.tasks
      .insert({ ...key, title: 'Ship', dueAt: '2026-09-01T09:00:00.000Z' })
      .pipe(Effect.provide(lastReleaseDb.layer));
    const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
      Effect.provide(db.layer),
    );
    yield* Proof.assert(
      'the SQLite row is v1 with the old field',
      stored?.data._v === 'v1' && 'dueAt' in stored.data,
    );
    return { db, storedBefore: stored };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const read = yield* App.entities.tasks.get(key);
      const written = yield* App.entities.tasks.getAndUpdate(key, {
        title: 'Ship it',
      });
      const [storedAfter] = yield* Stream.runCollect(StdTable.scan(App));
      return { read, written, storedAfter };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ read, storedAfter }) =>
    Effect.gen(function* () {
      yield* Proof.assert(
        'the old string became a Date in the v2 value',
        read?.value.due instanceof Date &&
          read.value.due.toISOString() === '2026-09-01T09:00:00.000Z',
      );
      yield* Proof.assert(
        'the row is stored at v2, the date as its ISO string',
        storedAfter?.data._v === 'v2' &&
          storedAfter.data.due === '2026-09-01T09:00:00.000Z' &&
          !('dueAt' in storedAfter.data),
      );
    }),
});
