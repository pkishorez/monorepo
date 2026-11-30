import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { clientOf } from '@kestack/connect/plugin';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import { atOf, type ComputerTodosShape } from './shared/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

export const workers: WorkersOf<typeof ComputerTodosShape> = {
  watch: {
    while: ({ state }) => state._tag !== 'Failed',
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const todos = yield* clientOf(TodosPlugin, atOf(model));
        yield* Stream.runForEach(todos.Watch(), (now) =>
          self.send({ _tag: 'Watched', todos: now }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch((error) =>
          self.send({ _tag: 'WatchFailed', reason: reasonOf(error) }),
        ),
      ),
  },
};
