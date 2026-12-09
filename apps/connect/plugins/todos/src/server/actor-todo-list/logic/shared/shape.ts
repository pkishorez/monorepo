import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServerHost } from '@kestack/connect-plugin';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Title, Todo, TodoNotFound } from '../../../../contract/index.ts';
import { todosTable } from '../../../db/index.ts';

const Todos = Schema.Array(Todo);

export const TodoListShape = Actor.define('TodoList', {
  description:
    'This Computer’s to-dos: opened from its table, and each change written to the table before the list shows it.',
  requires: [StdTableService(todosTable.logicalName), ConnectServerHost],
  state: {
    Opening: {},
    Open: { todos: Todos },
    Failed: { why: Schema.String },
  },
  message: {
    Opened: { todos: Todos },
    OpenFailed: { why: Schema.String },
    Added: { todo: Todo },
    Marked: { todo: Todo },
    Removed: { id: Schema.String },
  },
  operations: {
    list: { result: Todos },
    watch: { stream: Todos },
    add: { args: { title: Title }, result: Todo },
    setDone: {
      args: { id: Schema.String, done: Schema.Boolean },
      result: Todo,
      error: TodoNotFound,
    },
    remove: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: TodoNotFound,
    },
    assets: { result: Schema.Array(Schema.String) },
  },
});
