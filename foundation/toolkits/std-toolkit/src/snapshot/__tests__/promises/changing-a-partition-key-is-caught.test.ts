import { Effect, Schema } from 'effect';
import { check, promise } from '../../../core/__tests__/promise.ts';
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
const rekeyed = StdTable.define('board').primary('pk', 'sk').build();
const rekeyedTask = rekeyed
  .entity(Task)
  .primary({ pk: ['ownerId'] })
  .build();
const Rekeyed = StdTable.make(rekeyed, { tasks: rekeyedTask });

promise({
  title: "Changing an entity's partition key is caught as breaking",
  prepare: Effect.gen(function* () {
    const accepted = TableSnapshot.capture(Shipped);
    yield* check(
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
    check(
      'the re-key is breaking',
      changes.some(({ impact }) => impact === 'breaking'),
    ),
});
