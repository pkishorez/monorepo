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

export const listTodos = Action.make('list_todos', {
  about:
    'Every to-do on this Computer, newest first, each with its id, title, whether it is done, and when it was added (ms since the epoch).',
  output: Todos,
});

export const addTodo = Action.make('add_todo', {
  about:
    'Adds a to-do to this Computer, not done, and gives it back with its id.',
  input: { title: Title },
  output: Todo,
  changes: true,
});

export const setDone = Action.make('set_done', {
  about: 'Marks a to-do done or not done, and gives it back.',
  input: { id: Id, done: Schema.Boolean },
  output: Todo,
  error: TodoNotFound,
  changes: true,
});

export const removeTodo = Action.make('remove_todo', {
  about: 'Removes a to-do for good.',
  input: { id: Id },
  output: Schema.Struct({ removed: Schema.String }),
  error: TodoNotFound,
  changes: true,
});

export const clearDone = Action.make('clear_done', {
  about: 'Removes every done to-do for good, and says how many went.',
  for: 'mcp',
  output: Schema.Struct({ cleared: Schema.Number }),
  changes: true,
});

export const watch = Action.stream('watch', {
  output: Schema.Array(Todo),
});
