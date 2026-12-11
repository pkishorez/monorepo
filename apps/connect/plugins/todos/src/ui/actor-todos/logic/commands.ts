import { Cause, Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { Plugin } from '@kestack/connect-plugin/ui';
import { addTodo, removeTodo, setDone } from '../../../actions.ts';
import { type Change, TodosReplica, Unsaved } from './shared/index.ts';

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

const isGone = (exit: Exit.Failure<unknown, unknown>) => {
  const error = Cause.squash(exit.cause);
  return (
    typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'TodoNotFound'
  );
};

const run = (computer: string, change: Change) => {
  switch (change._tag) {
    case 'Add':
      return Effect.asVoid(
        AddTodo({ computer, input: { title: change.title } }),
      );
    case 'Mark':
      return Effect.asVoid(
        SetDone({ computer, input: { id: change.id, done: change.done } }),
      );
    case 'Remove':
      return Effect.asVoid(RemoveTodo({ computer, input: { id: change.id } }));
  }
};

export const save = Command.make('save', {
  args: Unsaved,
  run: ({ computer, change }) =>
    Effect.map(Effect.exit(run(computer, change)), (exit) =>
      Exit.isSuccess(exit) || isGone(exit)
        ? undefined
        : { _tag: 'Failed' as const, computer, change },
    ),
});
