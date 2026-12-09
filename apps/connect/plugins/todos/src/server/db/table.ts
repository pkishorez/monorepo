import { StdTable } from '@kestack/std-toolkit/db';
import { TodoRecord } from './todo.ts';

const table = StdTable.define('todos').primary('pk', 'sk').build();

const todos = table
  .entity(TodoRecord)
  .primary({ pk: ['list'] })
  .build();

export const todosTable = StdTable.make(table, { todos });
