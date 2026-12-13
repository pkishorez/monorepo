import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Todo, TodoNotFound } from '../../../../actions.ts';
import { Shelf } from '../../../services/shelf/contract/index.ts';

export const TodosShape = Actor.define('Todos', {
  description:
    'The to-dos of this Computer: the one writer of their table, which it writes in order and says when each change is kept',
  requires: [Shelf],
  model: {
    todos: Schema.Array(Todo),
    saved: Schema.Array(Todo),
    version: Schema.Number,
    kept: Schema.Number,
    tries: Schema.Number,
  },
  state: {
    Recovering: {},
    Open: {},
    Broken: Schema.Struct({ why: Schema.String }).annotate({
      description:
        'A read or a write failed; it reads its rows again after a wait that grows with each failure.',
    }),
  },
  message: {
    Recovered: { todos: Schema.Array(Todo) },
    Added: { todo: Todo },
    Marked: { id: Schema.String, done: Schema.Boolean },
    Removed: { ids: Schema.Array(Schema.String) },
    Kept: { version: Schema.Number, todos: Schema.Array(Todo) },
    Broke: { why: Schema.String },
    Again: {},
  },
  operations: {
    add: { args: { title: Schema.String }, result: Todo, error: Schema.Never },
    mark: {
      args: { id: Schema.String, done: Schema.Boolean },
      result: Todo,
      error: TodoNotFound,
    },
    remove: {
      args: { id: Schema.String },
      result: Schema.String,
      error: TodoNotFound,
    },
    clear: { args: {}, result: Schema.Number, error: Schema.Never },
  },
});
