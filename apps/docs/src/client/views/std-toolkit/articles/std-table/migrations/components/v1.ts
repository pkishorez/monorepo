import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { StdTable } from '@kestack/std-toolkit/table';

// A copy of the table as it shipped: v1, since it named no version.
const table = StdTable.define('board').primary('pk', 'sk').build();

const Task = EntityESchema.make('Task', 'taskId', {
  title: Schema.String,
  person: Schema.String,
}).build();

export const BoardV1 = StdTable.make(table, {
  tasks: table.entity(Task).primary().build(),
});
