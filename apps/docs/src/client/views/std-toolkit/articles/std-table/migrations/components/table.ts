import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { StdTable } from '@kestack/std-toolkit/table';

// The table your app uses. Its name stays, its version is new.
const table = StdTable.define('board', 'v2').primary('pk', 'sk').build();

const Task = EntityESchema.make('Task', 'taskId', {
  personId: Schema.String,
  title: Schema.String,
}).build();

const Person = EntityESchema.make('Person', 'personId', {
  name: Schema.String,
}).build();

export const Board = StdTable.make(table, {
  // Tasks are now kept by person, which no added version could do.
  tasks: table
    .entity(Task)
    .primary({ pk: ['personId'] })
    .build(),
  people: table.entity(Person).primary().build(),
});
