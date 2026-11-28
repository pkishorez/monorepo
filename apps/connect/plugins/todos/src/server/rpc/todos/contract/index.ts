import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const TITLE_MAX = 200;

export const Title = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(TITLE_MAX),
);

export const Todo = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
});
export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()(
  'TodoNotFound',
  { id: Schema.String },
) {}

export const TodosApi = RpcGroup.make(
  Rpc.make('Watch', { success: Schema.Array(Todo), stream: true }),
  Rpc.make('Add', { payload: { title: Title }, success: Todo }),
  Rpc.make('SetDone', {
    payload: { id: Schema.String, done: Schema.Boolean },
    success: Todo,
    error: TodoNotFound,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Schema.Void,
    error: TodoNotFound,
  }),
);

export type Todo = typeof Todo.Type;
