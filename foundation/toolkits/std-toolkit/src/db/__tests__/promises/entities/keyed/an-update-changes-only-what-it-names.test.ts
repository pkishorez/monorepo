import { Effect, Schema } from 'effect';
import {
  budget,
  check,
  promise,
} from '../../../../../core/__tests__/promise.ts';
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
  title:
    'An update changes only the fields it names and moves the update stamp',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const before = yield* App.entities.tasks
      .insert({ ...key, title: 'Write the plan', status: 'open' })
      .pipe(Effect.provide(db.layer));
    yield* check('the task starts open', before.value.status === 'open');
    return { db, before };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const updated = yield* App.entities.tasks.getAndUpdate(key, {
        status: 'done',
      });
      const renamed = yield* App.entities.tasks.getAndUpdate(
        key,
        (current) => ({
          title: `${current.title} (v2)`,
        }),
      );
      const stored = yield* App.entities.tasks.get(key);
      return { updated, renamed, stored };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ updated, stored }, { before }) =>
    Effect.gen(function* () {
      yield* check(
        'the partial changed status and kept the title',
        updated.value.status === 'done' &&
          updated.value.title === 'Write the plan',
      );
      yield* check(
        'a callback update read the current value',
        stored?.value.title === 'Write the plan (v2)' &&
          stored.value.status === 'done',
      );
      yield* check(
        'every write moved the update stamp forward',
        before.meta._u < updated.meta._u &&
          updated.meta._u < (stored?.meta._u ?? ''),
      );
      yield* budget('StdTable.getAndUpdate', '50 millis');
    }),
});
