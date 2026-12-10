import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { PICKED_KEY, todos } from './shared/index.ts';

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
    Effect.map(Effect.exit(todos.on(place).add_todo({ title })), (exit) => ({
      _tag: 'Added' as const,
      failed: failedOf(exit),
    })),
});

export const mark = Command.make('mark', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    done: Schema.Boolean,
  }),
  run: ({ place, id, done }) =>
    Effect.map(Effect.exit(todos.on(place).set_done({ id, done })), ended),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(Effect.exit(todos.on(place).remove_todo({ id })), ended),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) =>
    Effect.sync(() => {
      try {
        globalThis.localStorage?.setItem(PICKED_KEY, place);
      } catch {
        return;
      }
    }),
});
