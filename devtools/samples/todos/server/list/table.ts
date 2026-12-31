import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Kept = EntityESchema.make('Todo', 'id', {
  owner: Schema.String,
  title: Schema.String,
  addedWith: Schema.String,
  addedAt: Schema.String,
}).build();

const table = StdTable.define('todos').primary('pk', 'sk').build();

export const todosTable = StdTable.make(table, {
  todos: table
    .entity(Kept)
    .primary({ pk: ['owner'] })
    .build(),
});
