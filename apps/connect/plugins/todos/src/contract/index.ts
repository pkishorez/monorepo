import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';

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
  Rpc.make('Assets', { success: Schema.Array(Schema.String) }),
);

const ById = Schema.Struct({
  id: Schema.String.annotate({
    description: 'The id of the to-do, as list_todos gives it.',
  }),
});

export const TodosTools = Toolkit.make(
  Tool.make('list_todos', {
    description:
      'Every to-do on this Computer, newest first, each with its id, title, whether it is done, and when it was added (ms since the epoch).',
    parameters: Tool.EmptyParams,
    success: Schema.Struct({ todos: Schema.Array(Todo) }),
  }),
  Tool.make('add_todo', {
    description:
      'Adds a to-do to this Computer, not done, and gives it back with its id.',
    parameters: Schema.Struct({
      title: Title.annotate({
        description: 'What is to be done, in one line of up to 200 characters.',
      }),
    }),
    success: Todo,
  }),
  Tool.make('complete_todo', {
    description: 'Marks a to-do done, and gives it back.',
    parameters: ById,
    success: Todo,
    failure: TodoNotFound,
  }),
  Tool.make('reopen_todo', {
    description: 'Marks a done to-do not done again, and gives it back.',
    parameters: ById,
    success: Todo,
    failure: TodoNotFound,
  }),
  Tool.make('remove_todo', {
    description: 'Removes a to-do for good.',
    parameters: ById,
    success: Schema.Struct({ removed: Schema.String }),
    failure: TodoNotFound,
  }),
);

export const TodosPlugin = Plugin.define({
  name: 'todos',
  title: 'Todos',
  about:
    'A short list of to-dos kept on each Computer: list them, add one, mark one done or not, remove one.',
  api: TodosApi,
  tools: TodosTools,
  uses: [],
});

export type Todo = typeof Todo.Type;
