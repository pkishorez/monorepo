import { Effect, Schema } from 'effect';
import { Plugin, Replica } from '@kestack/connect-plugin/ui';
import { watch } from '../../actions.ts';
import { TodosPlugin } from '../../plugin.ts';

export const TodoRows = Plugin.collection('todos', {
  plugin: TodosPlugin,
  from: watch,
});

const todosOn = Plugin.client(TodosPlugin).on;

export const SetDone = Replica.mutation('SetDone', {
  requires: { todos: TodoRows },
  args: Schema.Struct({
    computer: Schema.String,
    id: Schema.String,
    done: Schema.Boolean,
  }),
  optimistic: ({ computer, id, done }, { todos }) =>
    todos.at({ computer }).update(id, (todo) => {
      todo.done = done;
    }),
  run: ({ computer, id, done }) =>
    todosOn(computer)
      .set_done({ id, done })
      .pipe(Effect.catchTag('TodoNotFound', () => Effect.succeed(null))),
  commit: (todo, { computer, id }, { todos }) =>
    todo === null
      ? todos.at({ computer }).remove([id])
      : todos.at({ computer }).upsert([todo]),
});

export const RemoveTodo = Replica.mutation('RemoveTodo', {
  requires: { todos: TodoRows },
  args: Schema.Struct({ computer: Schema.String, id: Schema.String }),
  optimistic: ({ computer, id }, { todos }) =>
    todos.at({ computer }).delete(id),
  run: ({ computer, id }) =>
    Effect.asVoid(todosOn(computer).remove_todo({ id })).pipe(
      Effect.catchTag('TodoNotFound', () => Effect.void),
    ),
  commit: (_removed, { computer, id }, { todos }) =>
    todos.at({ computer }).remove([id]),
});

export const Changes = Replica.transactions([SetDone, RemoveTodo]);
