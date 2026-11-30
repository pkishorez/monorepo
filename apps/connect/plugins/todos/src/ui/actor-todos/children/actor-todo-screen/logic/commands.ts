import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import {
  instanceAt,
  Pick,
  TodosDevice,
  TodosReplica,
  wireOf,
} from '../../../logic/shared/index.ts';
import { AddArgs, RememberArgs } from './shared/index.ts';

const PICK = 'todos';

const encodePick = Schema.encodeEffect(Pick.entity);

const AddTodo = Replica.mutation('AddTodo', {
  uses: [TodosReplica],
  into: ({ key }: typeof AddArgs.Type) => [TodosReplica.at(key)],
  run: ({ key, title }) =>
    Effect.gen(function* () {
      const todos = yield* clientOf(TodosPlugin, instanceAt(key));
      const added = yield* todos.Add({ title });
      return [yield* wireOf(added)];
    }).pipe(Effect.scoped),
});

const Remember = Replica.mutation('Remember', {
  uses: [TodosDevice],
  into: () => [TodosDevice.at()],
  optimistic: ({ instance }: typeof RememberArgs.Type) => {
    const picks = TodosDevice.at().picks;
    if (picks.has(PICK))
      picks.update(PICK, (draft) => {
        draft.instance = instance;
      });
    else picks.insert({ id: PICK, instance });
  },
  run: ({ instance }) =>
    Effect.gen(function* () {
      const _u = yield* nextUlid;
      return [
        yield* encodePick({
          value: { id: PICK, instance },
          meta: { _e: 'Pick', _v: Pick.latestVersion, _d: false, _u },
        }),
      ];
    }),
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

export const remember = Command.make('remember', {
  args: RememberArgs,
  run: (args) =>
    Effect.as(Effect.exit(Remember(args)), { _tag: 'Remembered' as const }),
});
