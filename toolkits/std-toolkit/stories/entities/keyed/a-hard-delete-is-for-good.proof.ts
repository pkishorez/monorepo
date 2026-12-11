import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const task = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const App = StdTable.make(table, { tasks: task });

const key = { boardId: 'work', taskId: 't1' };

export default Proof.make({
  title: 'A hard delete removes the task for good',
  description:
    'Unlike delete, danger.hardDelete leaves no tombstone, needs the explicit confirmation, and cannot be restored.',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const stored = yield* App.entities.tasks
      .insert({ ...key, title: 'Write the plan' })
      .pipe(Effect.provide(db.layer));
    yield* Proof.assert('the task exists', stored.meta._d === false);
    return { db, stored };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const removed = yield* App.entities.tasks.danger.hardDelete(
        key,
        'I KNOW WHAT I AM DOING',
      );
      const after = yield* App.entities.tasks.get(key);
      const restore = yield* App.entities.tasks.restore(key).pipe(
        Effect.match({
          onFailure: (error) => error.reason._tag,
          onSuccess: () => 'restored',
        }),
      );
      return { removed, after, restore };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ after, restore }) =>
    Effect.gen(function* () {
      yield* Proof.assert(
        'nothing is left to read, not even a tombstone',
        after === null,
      );
      yield* Proof.assert(
        'restore has nothing to bring back',
        restore === 'NoItemToUpdate',
      );
    }),
});
