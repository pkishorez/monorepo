import { Cause, Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { TodosReplica, wireOf } from '../../../logic/shared/index.ts';
import { AddArgs } from './shared/index.ts';

const AddTodo = Replica.mutation('AddTodo', {
  uses: [TodosReplica],
  into: ({ key }: typeof AddArgs.Type) => [TodosReplica.at(key)],
  run: ({ key, title }) =>
    Effect.gen(function* () {
      const rpc = yield* PluginUi.rpc(TodosPlugin);
      const todos = yield* rpc.need(atOf(key));
      const added = yield* todos.Add({ title });
      return [yield* wireOf(added)];
    }).pipe(Effect.scoped),
});

const plainly = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' && error !== null && '_tag' in error
    ? 'The Instance didn’t take it. Try again.'
    : 'Couldn’t reach the Instance. Check that it’s online, then try again.';
};

export const add = Command.make('add', {
  args: AddArgs,
  run: (args) =>
    Effect.map(Effect.exit(AddTodo(args)), (exit) => ({
      _tag: 'AddEnded' as const,
      title: args.title,
      failed: plainly(exit),
    })),
});
