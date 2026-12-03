import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const LIST = 'todos';

const TodoRecord = EntityESchema.make('Todo', 'id', {
  list: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
}).build();

const table = StdTable.define('todos').primary('pk', 'sk').build();

const todos = table
  .entity(TodoRecord)
  .primary({ pk: ['list'] })
  .build();

export const todosTable = StdTable.make(table, { todos });
