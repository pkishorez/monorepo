import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Plugin } from '@kestack/connect-plugin/ui';
import { addTodo, removeTodo, setDone } from '../../../actions.ts';
import { TodosReplica } from './shared/index.ts';

const AddTodo = Plugin.mutation(TodosReplica, addTodo, {
  into: 'todos',
  optimistic: ({ computer, input, pending }) =>
    TodosReplica.at(computer).todos.insert({
      id: pending,
      title: input.title,
      done: false,
      createdAt: Date.now(),
    }),
});

const SetDone = Plugin.mutation(TodosReplica, setDone, {
  into: 'todos',
  optimistic: ({ computer, input }) => {
    const todos = TodosReplica.at(computer).todos;
    if (todos.has(input.id))
      todos.update(input.id, (todo) => {
        todo.done = input.done;
      });
  },
});

const RemoveTodo = Plugin.mutation(TodosReplica, removeTodo, {
  into: 'todos',
  optimistic: ({ computer, input }) => {
    const todos = TodosReplica.at(computer).todos;
    if (todos.has(input.id)) todos.delete(input.id);
  },
  answer: ({ input }) => ({ removed: [input.id] }),
});

const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'TodoNotFound'
    ? 'That to-do is already gone.'
    : 'Couldn’t reach that Computer, so nothing changed. Try again.';
};

const ended = (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  failed: failedOf(exit),
});

export const add = Command.make('add', {
  args: Schema.Struct({ place: Schema.String, title: Schema.String }),
  run: ({ place, title }) =>
    Effect.map(
      Effect.exit(AddTodo({ computer: place, input: { title } })),
      ended,
    ),
});

export const mark = Command.make('mark', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    done: Schema.Boolean,
  }),
  run: ({ place, id, done }) =>
    Effect.map(
      Effect.exit(SetDone({ computer: place, input: { id, done } })),
      ended,
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(
      Effect.exit(RemoveTodo({ computer: place, input: { id } })),
      ended,
    ),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) => Effect.ignore(Plugin.pick(place)),
});
