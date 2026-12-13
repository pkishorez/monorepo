import { Cause, Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import type { Todo } from '../../../actions.ts';
import { Shelf } from '../../services/shelf/contract/index.ts';
import type { TodosShape } from './shared/index.ts';

const reported = <A, E, R>(
  self: Pick<SelfOf<typeof TodosShape>, 'send'>,
  work: Effect.Effect<A, E, R>,
) =>
  work.pipe(
    Effect.catchCause((cause) =>
      Cause.hasInterruptsOnly(cause)
        ? Effect.interrupt
        : Effect.asVoid(self.send({ _tag: 'Broke', why: Cause.pretty(cause) })),
    ),
  );

export const recovering: WorkersOf<typeof TodosShape, 'Recovering'> = {
  load: {
    run: (self) =>
      reported(
        self,
        Effect.gen(function* () {
          const todos = yield* (yield* Shelf).load;
          yield* self.send({ _tag: 'Recovered', todos });
        }),
      ),
  },
};

export const open: WorkersOf<typeof TodosShape, 'Open'> = {
  keep: {
    run: (self) =>
      reported(
        self,
        Effect.gen(function* () {
          const shelf = yield* Shelf;
          let before: ReadonlyArray<Todo> = (yield* self.get).model.todos;
          yield* Stream.runForEach(self.changes, ({ model }) =>
            model.todos === before
              ? Effect.void
              : Effect.gen(function* () {
                  yield* shelf.write(before, model.todos);
                  before = model.todos;
                  yield* self.send({ _tag: 'Kept', version: model.version });
                }),
          );
        }),
      ),
  },
};
