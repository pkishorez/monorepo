import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

// Release 1 of the app: a task has a title.
const TaskV1 = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

// Release 2 adds a priority, and says what old tasks get: 'low'.
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
    ...v1,
    priority: 'low' as const,
  }))
  .build();

// Each release puts its Task on the same table, 'board'.
const tableV1 = StdTable.define('board').primary('pk', 'sk').build();
export const release1 = StdTable.make(tableV1, {
  tasks: tableV1
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build(),
});

const table = StdTable.define('board').primary('pk', 'sk').build();
export const release2 = StdTable.make(table, {
  tasks: table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build(),
});
