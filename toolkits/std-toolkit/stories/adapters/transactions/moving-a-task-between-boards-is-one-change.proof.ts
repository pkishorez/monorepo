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

export default Proof.make({
  title:
    'Moving a task between boards lands both writes under one update stamp',
  description:
    'A key cannot change in an update, so a move is an insert on the new board plus a delete on the old one, committed together.',
  critical: true,
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const onWork = yield* App.entities.tasks
      .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
      .pipe(Effect.provide(db.layer));
    yield* Proof.assert('the task is on work', onWork.meta._d === false);
    return { db, onWork };
  }),
  act: ({ db, onWork }) =>
    Effect.gen(function* () {
      const arrive = yield* App.entities.tasks.tx.insert({
        ...onWork.value,
        boardId: 'home',
      });
      const leave = yield* App.entities.tasks.tx.delete({
        boardId: 'work',
        taskId: 't1',
      });
      const [arrived, left] = yield* App.transact([arrive, leave]);
      const home = yield* App.entities.tasks.get({
        boardId: 'home',
        taskId: 't1',
      });
      const work = yield* App.entities.tasks.get({
        boardId: 'work',
        taskId: 't1',
      });
      return { arrived, left, home, work };
    }).pipe(Effect.provide(db.layer)),
  verify: ({ arrived, left, home, work }) =>
    Effect.gen(function* () {
      yield* Proof.assert('the task is live on home', home?.meta._d === false);
      yield* Proof.assert(
        'the old copy is a tombstone on work',
        work?.meta._d === true,
      );
      yield* Proof.assert(
        'both writes carry one update stamp',
        arrived.meta._u === left.meta._u && home?.meta._u === arrived.meta._u,
      );
      yield* Proof.budget('StdTable.transact', '50 millis');
    }),
});
