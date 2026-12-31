import { Console, Effect, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';

const fields = { boardId: Schema.String, title: Schema.String };
const priority = Schema.Literals(['low', 'high']);

// A fresh 'board' table: each release defines its own.
const boardTable = () =>
  StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();

// What you shipped: Task at v1.
const shippedTable = boardTable();
const shipped = StdTable.make(shippedTable, {
  tasks: shippedTable
    .entity(EntityESchema.make('Task', 'taskId', fields).build())
    .primary({ pk: ['boardId'] })
    .build(),
});

// Next release, one way: priority added as v2.
const addedAVersionTable = boardTable();
const addedAVersion = StdTable.make(addedAVersionTable, {
  tasks: addedAVersionTable
    .entity(
      EntityESchema.make('Task', 'taskId', fields)
        .evolve('v2', { priority }, (v1) => ({
          ...v1,
          priority: 'low' as const,
        }))
        .build(),
    )
    .primary({ pk: ['boardId'] })
    .build(),
});

// Another way: priority written straight into v1.
const editedV1Table = boardTable();
const editedV1 = StdTable.make(editedV1Table, {
  tasks: editedV1Table
    .entity(
      EntityESchema.make('Task', 'taskId', { ...fields, priority }).build(),
    )
    .primary({ pk: ['boardId'] })
    .build(),
});

// A third: a new index, byTitle.
const addedAnIndexTable = boardTable();
const addedAnIndex = StdTable.make(addedAnIndexTable, {
  tasks: addedAnIndexTable
    .entity(EntityESchema.make('Task', 'taskId', fields).build())
    .primary({ pk: ['boardId'] })
    .index('GSI1', 'byTitle', { pk: ['boardId'], sk: ['title'] })
    .build(),
});

// The snapshot of what you shipped.
const accepted = TableSnapshot.capture(shipped);

export const program = Effect.gen(function* () {
  yield* Console.log('what you shipped', accepted);
  for (const [change, next] of [
    ['priority added as v2', addedAVersion],
    ['priority written into v1', editedV1],
    ['a byTitle index added', addedAnIndex],
  ] as const) {
    // Each difference, with its verdict in `impact`.
    const changes = TableSnapshot.diff(accepted, TableSnapshot.capture(next));
    yield* Console.log(change, changes);
    yield* Console.log(TableSnapshot.renderChanges(changes));
  }
});
