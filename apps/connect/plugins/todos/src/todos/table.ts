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

export const todosTable = StdTable.make('todos').primary('pk', 'sk').build();

export const todoRecords = todosTable
  .entity(TodoRecord)
  .primary({ pk: ['list'] })
  .build();
