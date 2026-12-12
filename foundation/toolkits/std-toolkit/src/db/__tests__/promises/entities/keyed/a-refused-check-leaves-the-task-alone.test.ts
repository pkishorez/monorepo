import { Effect, Schema } from 'effect';
import { check, promise } from '../../../../../core/__tests__/promise.ts';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  status: Schema.Literals(['open', 'done']),
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const task = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const App = StdTable.make(table, { tasks: task });

const key = { boardId: 'work', taskId: 't1' };

promise({
  title: 'An update whose check refuses the current value writes nothing',
  description:
    'A `check` judges the value read at write time; a refusal fails with CheckRefused and the stored task keeps its update stamp.',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const done = yield* App.entities.tasks
      .insert({ ...key, title: 'Write the plan', status: 'done' })
      .pipe(Effect.provide(db.layer));
    yield* check('the task is already done', done.value.status === 'done');
    return { db, done };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const reason = yield* App.entities.tasks
        .getAndUpdate(
          key,
          { title: 'Renamed' },
          { check: (current) => current.status === 'open' },
        )
        .pipe(
          Effect.match({
            onFailure: (error) => error.reason._tag,
            onSuccess: () => 'written',
          }),
        );
      const stored = yield* App.entities.tasks.get(key);
      return { reason, stored };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ reason, stored }, { done }) =>
    Effect.gen(function* () {
      yield* check(
        'the update fails as CheckRefused',
        reason === 'CheckRefused',
      );
      yield* check(
        'the stored task is unchanged',
        stored?.value.title === 'Write the plan' &&
          stored.meta._u === done.meta._u,
      );
    }),
});
