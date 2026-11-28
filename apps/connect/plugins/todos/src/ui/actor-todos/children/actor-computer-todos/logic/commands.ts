import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { TodosPlugin } from '../../../../../server/rpc/contract/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

const settle = <E, R>(call: Effect.Effect<unknown, E, R>) =>
  call.pipe(
    Effect.as({ _tag: 'Called' as const }),
    Effect.scoped,
    Effect.catch((error) =>
      Effect.succeed({ _tag: 'CallFailed' as const, reason: reasonOf(error) }),
    ),
  );

export const add = Command.make('add', {
  args: Schema.Struct({ computer: Schema.String, title: Schema.String }),
  run: ({ computer, title }) =>
    settle(
      Effect.flatMap(clientOf(TodosPlugin, computer), (todos) =>
        todos.Add({ title }),
      ),
    ),
});

export const mark = Command.make('mark', {
  args: Schema.Struct({
    computer: Schema.String,
    id: Schema.String,
    done: Schema.Boolean,
  }),
  run: ({ computer, id, done }) =>
    settle(
      Effect.flatMap(clientOf(TodosPlugin, computer), (todos) =>
        todos.SetDone({ id, done }),
      ),
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ computer: Schema.String, id: Schema.String }),
  run: ({ computer, id }) =>
    settle(
      Effect.flatMap(clientOf(TodosPlugin, computer), (todos) =>
        todos.Remove({ id }),
      ),
    ),
});
