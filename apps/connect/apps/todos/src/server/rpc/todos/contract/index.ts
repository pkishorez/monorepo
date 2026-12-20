import { Schema } from 'effect';
import { Rpc } from 'effect/rpc';
import { defineAppContract, Refused } from '@kestack/connect-sdk/contract';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Todo = EntityESchema.make('Todo', 'todoId', {
  list: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.String,
}).build();

export const INBOX = 'inbox';

const After = { after: Schema.NullOr(Schema.String) };

export const TodosContract = defineAppContract(
  Rpc.make('TodosAfter', {
    payload: After,
    success: Schema.Array(Todo.entity),
    error: Refused,
  }),
  Rpc.make('Todos', {
    payload: After,
    success: Schema.Array(Todo.entity),
    error: Refused,
    stream: true,
  }),
  Rpc.make('AddTodo', {
    payload: {
      todoId: Schema.String,
      title: Schema.String,
      createdAt: Schema.String,
    },
    success: Todo.entity,
    error: Refused,
  }),
  Rpc.make('UpdateTodo', {
    payload: {
      todoId: Schema.String,
      title: Schema.optionalKey(Schema.String),
      done: Schema.optionalKey(Schema.Boolean),
    },
    success: Todo.entity,
    error: Refused,
  }),
  Rpc.make('DeleteTodo', {
    payload: { todoId: Schema.String },
    success: Todo.entity,
    error: Refused,
  }),
);

export { Refused };
export type Todo = typeof Todo.Type;
