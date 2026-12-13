import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';

export const TITLE_MAX = 200;

export const Title = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(TITLE_MAX),
).annotate({
  description: 'What is to be done, in one line of up to 200 characters.',
});

export const Todo = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
});
export type Todo = typeof Todo.Type;

export class TodoNotFound extends Schema.TaggedError<TodoNotFound>()(
  'TodoNotFound',
  { id: Schema.String },
) {}

const Id = Schema.String.annotate({
  description: 'The id of the to-do, as list_todos gives it.',
});

const Todos = Schema.Struct({ todos: Schema.Array(Todo) });

export const listTodos = Action.query('list_todos', {
  about:
    'Every to-do on this Computer, newest first, each with its id, title, whether it is done, and when it was added (ms since the epoch).',
  output: Todos,
});

export const addTodo = Action.mutation('add_todo', {
  about:
    'Adds a to-do to this Computer, not done, and gives it back with its id.',
  input: { title: Title },
  output: Todo,
  risk: 'safe',
});

export const setDone = Action.mutation('set_done', {
  about: 'Marks a to-do done or not done, and gives it back.',
  input: { id: Id, done: Schema.Boolean },
  output: Todo,
  error: TodoNotFound,
  risk: 'safe',
});

export const removeTodo = Action.mutation('remove_todo', {
  about: 'Removes a to-do for good.',
  input: { id: Id },
  output: Schema.Struct({ removed: Schema.String }),
  error: TodoNotFound,
  risk: 'danger',
  example: { id: '6f1c2a9e-4b7d-4e3a-9c58-2d0b7e41a6f3' },
});

export const clearDone = Action.mutation('clear_done', {
  about: 'Removes every done to-do for good, and says how many went.',
  for: 'mcp',
  output: Schema.Struct({ cleared: Schema.Number }),
  risk: 'danger',
});

export const watch = Action.stream('watch', {
  output: Schema.Array(Todo),
});
