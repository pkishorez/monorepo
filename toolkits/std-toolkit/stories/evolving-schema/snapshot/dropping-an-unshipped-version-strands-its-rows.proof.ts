import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const TaskTryingDueDate = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { dueDate: Schema.NullOr(Schema.String) }, (v1) => ({
    ...v1,
    dueDate: null,
  }))
  .build();
const TaskWithoutDueDate = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const trialTable = StdTable.define('board').primary('pk', 'sk').build();
const trialTask = trialTable
  .entity(TaskTryingDueDate)
  .primary({ pk: ['boardId'] })
  .build();
const Trial = StdTable.make(trialTable, { tasks: trialTask });
const table = StdTable.define('board').primary('pk', 'sk').build();
const task = table
  .entity(TaskWithoutDueDate)
  .primary({ pk: ['boardId'] })
  .build();
const App = StdTable.make(table, { tasks: task });

export default Proof.make({
  title: 'Dropping a version that never shipped strands the rows saved with it',
  description:
    'Nothing freezes a version but an approved snapshot, so a draft is free to drop, but a row stamped with it can no longer be read. Keep drafts on the Memory adapter.',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const saved = yield* Trial.entities.tasks
      .insert({ taskId: 't1', boardId: 'work', title: 'Plan', dueDate: null })
      .pipe(Effect.provide(db.layer));
    yield* Proof.assert(
      'the trial build stored it at v2',
      saved.meta._v === 'v2',
    );
    return { db, saved };
  }),
  act: ({ db }) =>
    App.entities.tasks.get({ boardId: 'work', taskId: 't1' }).pipe(
      Effect.provide(db.layer),
      Effect.match({
        onFailure: (error) => ({ read: null, reason: error.reason._tag }),
        onSuccess: (read) => ({ read, reason: null }),
      }),
    ),
  verify: ({ read, reason }) =>
    Effect.gen(function* () {
      yield* Proof.assert(
        'the build without v2 cannot read the row',
        read === null,
      );
      yield* Proof.assert(
        'the read fails as DecodeFailed',
        reason === 'DecodeFailed',
      );
    }),
});
