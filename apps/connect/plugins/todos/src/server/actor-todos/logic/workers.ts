import { Cause, Duration, Effect, Stream } from 'effect';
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

const FIRST_WAIT = Duration.millis(200);

const LONGEST_WAIT = Duration.seconds(10);

const waitAfter = (tries: number) =>
  Duration.min(
    Duration.times(FIRST_WAIT, 2 ** Math.max(0, tries - 1)),
    LONGEST_WAIT,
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
          let before: ReadonlyArray<Todo> = (yield* self.get).model.saved;
          yield* Stream.runForEach(self.changes, ({ model }) =>
            model.todos === before
              ? Effect.void
              : Effect.gen(function* () {
                  yield* shelf.write(before, model.todos);
                  before = model.todos;
                  yield* self.send({
                    _tag: 'Kept',
                    version: model.version,
                    todos: model.todos,
                  });
                }),
          );
        }),
      ),
  },
};

export const broken: WorkersOf<typeof TodosShape, 'Broken'> = {
  again: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* Effect.sleep(waitAfter(model.tries));
        yield* self.send({ _tag: 'Again' });
      }),
  },
};
