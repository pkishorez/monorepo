import { Effect, Schema, Stream } from 'effect';
import { check, promise } from '../../../../../core/__tests__/promise.ts';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const TaskV1 = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
    ...v1,
    priority: 'low' as const,
  }))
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

promise({
  title:
    'A board of tasks saved at different versions lists every task in the latest shape',
  description:
    'Each row is migrated from its own version, so a query never mixes shapes.',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    yield* Effect.gen(function* () {
      yield* LastRelease.entities.tasks.insert({
        taskId: 't1',
        boardId: 'work',
        title: 'Old one',
      });
      yield* LastRelease.entities.tasks.insert({
        taskId: 't2',
        boardId: 'work',
        title: 'Old two',
      });
      yield* App.entities.tasks.insert({
        taskId: 't3',
        boardId: 'work',
        title: 'New',
        priority: 'high',
      });
    }).pipe(Effect.provide(db.layer));
    const rows = yield* Stream.runCollect(StdTable.scan(App)).pipe(
      Effect.provide(db.layer),
    );
    const versions = rows.map(({ data }) => data._v).sort();
    yield* check(
      'two v1 rows and one v2 row are stored',
      versions.join() === 'v1,v1,v2',
    );
    return { db, storedVersions: versions };
  }),
  act: ({ db }) =>
    App.entities.tasks
      .query('primary', { pk: { boardId: 'work' }, '>=': null })
      .pipe(
        Effect.map((page) => ({
          listed: page.items.map(({ value, meta }) => ({
            taskId: value.taskId,
            priority: value.priority,
            _v: meta._v,
          })),
        })),
        Effect.provide(db.layer),
      ),
  verify: ({ listed }) =>
    Effect.gen(function* () {
      yield* check('all three are listed', listed.length === 3);
      yield* check(
        'every listed task is v2',
        listed.every(({ _v }) => _v === 'v2'),
      );
      yield* check(
        'old tasks got the default and the new one kept its own',
        listed.map(({ priority }) => priority).join() === 'low,low,high',
      );
    }),
});
