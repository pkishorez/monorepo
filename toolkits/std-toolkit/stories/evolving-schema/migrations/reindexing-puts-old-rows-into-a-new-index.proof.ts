import { Effect, Fiber, Schema, Stream } from 'effect';
import { Proof } from 'laymos/story';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  status: Schema.Literals(['open', 'done']),
}).build();

// The last release had no byStatus pattern. This release adds it on GSI1.
const lastRelease = StdTable.define('board')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
const oldTask = lastRelease
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
const table = StdTable.define('board')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
const task = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .index('GSI1', 'byStatus', { pk: ['status'], sk: ['title'] })
  .build();
const App = StdTable.make(table, { tasks: task });

const openTasks = App.entities.tasks.query('byStatus', {
  pk: { status: 'open' },
  '>=': null,
});

export default Proof.make({
  title:
    'A task stored before a new index existed is found by it once reindexed',
  description:
    'drift spots the missing index keys; reindex writes them under the same update stamp and announces nothing.',
  critical: true,
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const written = yield* LastRelease.entities.tasks
      .insert({ taskId: 't1', boardId: 'work', title: 'Plan', status: 'open' })
      .pipe(Effect.provide(db.layer));
    const before = yield* openTasks.pipe(Effect.provide(db.layer));
    yield* Proof.assert(
      'the new index cannot see the old task',
      before.items.length === 0,
    );
    return { db, written };
  }),
  act: ({ db }) =>
    Effect.gen(function* () {
      const listening = yield* Effect.forkChild(
        Stream.runCollect(App.subscribe().pipe(Stream.take(1))),
        { startImmediately: true },
      );
      const [stored] = yield* Stream.runCollect(StdTable.scan(App));
      const checked = yield* StdTable.drift(App, stored!);
      yield* StdTable.reindex(App, checked.currentForm);
      const [repaired] = yield* Stream.runCollect(StdTable.scan(App));
      const rechecked = yield* StdTable.drift(App, repaired!);
      const after = yield* openTasks;
      // The next real write is the first thing a subscriber hears.
      const finished = yield* App.entities.tasks.getAndUpdate(
        { boardId: 'work', taskId: 't1' },
        { status: 'done' },
      );
      const [firstNotice] = yield* Fiber.join(listening);
      return {
        drifted: checked.drifted,
        keysBefore: stored!.keys,
        keysAfter: repaired!.keys,
        driftedAfter: rechecked.drifted,
        found: after.items.map(({ value }) => value.taskId),
        stampAfterRepair: repaired!.meta._u,
        firstNoticeStamp: firstNotice?.meta._u ?? null,
        realWriteStamp: finished.meta._u,
      };
    }).pipe(Effect.provide(db.layer), Effect.provide(defaultBroadcaster)),
  verify: (output, { written }) =>
    Effect.gen(function* () {
      yield* Proof.assert('drift reported the old row', output.drifted);
      yield* Proof.assert(
        'after reindex the new index finds it',
        output.found.join() === 't1',
      );
      yield* Proof.assert(
        'a second check reports it clean',
        !output.driftedAfter,
      );
      yield* Proof.assert(
        'the repair kept the update stamp',
        output.stampAfterRepair === written.meta._u,
      );
      yield* Proof.assert(
        'the repair announced nothing',
        output.firstNoticeStamp === output.realWriteStamp,
      );
    }),
});
