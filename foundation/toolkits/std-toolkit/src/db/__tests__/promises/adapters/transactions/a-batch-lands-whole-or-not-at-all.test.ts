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

promise({
  title: 'A batch with one refused write writes nothing at all',
  description:
    'transact applies every op or none, and the failure reports one status per op so the caller can see which one refused.',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    yield* App.entities.tasks
      .insert({ taskId: 't1', boardId: 'work', title: 'Plan', status: 'open' })
      .pipe(Effect.provide(db.layer));
    yield* App.entities.tasks
      .insert({
        taskId: 't2',
        boardId: 'work',
        title: 'Review',
        status: 'open',
      })
      .pipe(Effect.provide(db.layer));
    const before = yield* App.entities.tasks
      .query('primary', { pk: { boardId: 'work' }, '>=': null })
      .pipe(Effect.provide(db.layer));
    yield* check('two open tasks exist', before.items.length === 2);
    return { db, before: before.items.map(({ value }) => value) };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const finish = yield* App.entities.tasks.tx.update(
        { boardId: 'work', taskId: 't1' },
        { status: 'done' },
      );
      const add = yield* App.entities.tasks.tx.insert({
        taskId: 't3',
        boardId: 'work',
        title: 'Ship',
        status: 'open',
      });
      const duplicate = yield* App.entities.tasks.tx.insert({
        taskId: 't2',
        boardId: 'work',
        title: 'Again',
        status: 'open',
      });
      const statuses = yield* App.transact([finish, add, duplicate]).pipe(
        Effect.match({
          onFailure: (error) =>
            error.reason._tag === 'TransactFailed'
              ? error.reason.operations.map(({ status, detail }) =>
                  detail ? `${status} (${detail})` : status,
                )
              : [error.reason._tag],
          onSuccess: () => null,
        }),
      );
      const after = yield* App.entities.tasks.query('primary', {
        pk: { boardId: 'work' },
        '>=': null,
      });
      return { statuses, after: after.items.map(({ value }) => value) };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ statuses, after }) =>
    Effect.gen(function* () {
      yield* check('the batch failed', statuses !== null);
      yield* check(
        'the report blames the third op',
        statuses?.[2]?.startsWith('missing') === true,
      );
      yield* check(
        't1 is still open',
        after.find(({ taskId }) => taskId === 't1')?.status === 'open',
      );
      yield* check('t3 was not added', after.length === 2);
    }),
});
