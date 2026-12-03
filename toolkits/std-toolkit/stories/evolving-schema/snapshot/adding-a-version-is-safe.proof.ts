import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';

const TaskV1 = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();
const TaskV2 = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
    ...v1,
    priority: 'low' as const,
  }))
  .build();

// Last deploy and this deploy of the same table.
const shipped = StdTable.define('board').primary('pk', 'sk').build();
const shippedTask = shipped
  .entity(TaskV1)
  .primary({ pk: ['boardId'] })
  .build();
const Shipped = StdTable.make(shipped, { tasks: shippedTask });
const next = StdTable.define('board').primary('pk', 'sk').build();
const nextTask = next
  .entity(TaskV2)
  .primary({ pk: ['boardId'] })
  .build();
const Next = StdTable.make(next, { tasks: nextTask });

export default Proof.make({
  title: 'Adding a version is a safe change',
  description:
    'Every row already stored still decodes, so the diff classifies the new version as safe.',
  prepare: Effect.gen(function* () {
    const accepted = TableSnapshot.capture(Shipped);
    yield* Proof.assert(
      'the accepted snapshot has Task v1 only',
      accepted.schemas[0]?.versions.length === 1,
    );
    return { accepted };
  }),
  act: ({ accepted }) =>
    Effect.sync(() => {
      const changes = TableSnapshot.diff(accepted, TableSnapshot.capture(Next));
      return { changes, rendered: TableSnapshot.renderChanges(changes) };
    }),
  verify: ({ changes }) =>
    Effect.gen(function* () {
      yield* Proof.assert('there is a change to report', changes.length > 0);
      yield* Proof.assert(
        'every change is safe',
        changes.every(({ impact }) => impact === 'safe'),
      );
      yield* Proof.assert(
        'the change is the added version v2',
        changes.some(
          ({ subject, action }) =>
            subject.kind === 'version' &&
            subject.version === 'v2' &&
            action === 'added',
        ),
      );
    }),
});
