import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  ownerId: Schema.String,
  title: Schema.String,
}).build();

const shipped = StdTable.define('board').primary('pk', 'sk').build();
const shippedTask = shipped
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const Shipped = StdTable.make(shipped, { tasks: shippedTask });
// Tasks now partitioned by owner: every stored row sits under a key this table never looks up.
const rekeyed = StdTable.define('board').primary('pk', 'sk').build();
const rekeyedTask = rekeyed
  .entity(Task)
  .primary({ pk: ['ownerId'] })
  .build();
const Rekeyed = StdTable.make(rekeyed, { tasks: rekeyedTask });

export default Proof.make({
  title: "Changing an entity's partition key is caught as breaking",
  critical: true,
  prepare: Effect.gen(function* () {
    const accepted = TableSnapshot.capture(Shipped);
    yield* Proof.assert(
      'Task is partitioned by board',
      accepted.entities[0]?.primary.pk.join() === 'boardId',
    );
    return { accepted };
  }),
  act: ({ accepted }) =>
    Effect.sync(() => {
      const changes = TableSnapshot.diff(
        accepted,
        TableSnapshot.capture(Rekeyed),
      );
      return { changes, rendered: TableSnapshot.renderChanges(changes) };
    }),
  verify: ({ changes }) =>
    Proof.assert(
      'the re-key is breaking',
      changes.some(({ impact }) => impact === 'breaking'),
    ),
});
