import { Cause, Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { TodosReplica, wireOf } from '../../../../../logic/shared/index.ts';
import { TodoArgs } from './shared/index.ts';

type Args = typeof TodoArgs.Type;

const clientAt = (key: string) =>
  Effect.flatMap(PluginUi.rpc(TodosPlugin), (rpc) => rpc.need(atOf(key)));

const Mark = Replica.mutation('MarkTodo', {
  uses: [TodosReplica],
  optimistic: ({ key, todo }: Args) =>
    TodosReplica.at(key).todos.update(todo.id, (draft) => {
      draft.done = todo.done;
    }),
  run: ({ key, todo }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(key);
      const kept = yield* todos.SetDone({ id: todo.id, done: todo.done });
      return [yield* wireOf(kept)];
    }).pipe(Effect.scoped),
});

const Remove = Replica.mutation('RemoveTodo', {
  uses: [TodosReplica],
  optimistic: ({ key, todo }: Args) =>
    TodosReplica.at(key).todos.delete(todo.id),
  run: ({ key, todo }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(key);
      yield* todos.Remove({ id: todo.id });
      return [yield* wireOf(todo, true)];
    }).pipe(Effect.scoped),
});

const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'TodoNotFound'
    ? 'That to-do is already gone.'
    : 'Couldn’t reach the Instance, so nothing changed. Try again.';
};

const ended = (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  failed: failedOf(exit),
});

export const mark = Command.make('mark', {
  args: TodoArgs,
  run: (args) => Effect.map(Effect.exit(Mark(args)), ended),
});

export const remove = Command.make('remove', {
  args: TodoArgs,
  run: (args) => Effect.map(Effect.exit(Remove(args)), ended),
});
