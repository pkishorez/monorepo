import { Cause, Duration, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Shelf } from '../../services/shelf/contract/index.ts';
import { idle, type ItemsShape } from './shared/index.ts';

const CHECK_AGAIN = Duration.minutes(1);

export const recovering: WorkersOf<typeof ItemsShape, 'Recovering'> = {
  load: {
    run: (self) =>
      Effect.gen(function* () {
        const rows = yield* (yield* Shelf).load;
        yield* self.send({ _tag: 'Recovered', rows });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.asVoid(
                self.send({ _tag: 'Unrecovered', why: Cause.pretty(cause) }),
              ),
        ),
      ),
  },
};

export const checking: WorkersOf<typeof ItemsShape, 'Checking'> = {
  check: {
    run: (self) =>
      Effect.gen(function* () {
        const missing = yield* (yield* Shelf).missing;
        yield* self.send({ _tag: 'Checked', missing });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.asVoid(
                self.send({ _tag: 'Unchecked', why: Cause.pretty(cause) }),
              ),
        ),
      ),
  },
};

export const unchecked: WorkersOf<typeof ItemsShape, 'Unchecked'> = {
  again: {
    run: (self) =>
      Effect.gen(function* () {
        yield* Effect.flatMap(Shelf, (shelf) =>
          shelf.said('The download tools could not be checked', 'warning'),
        );
        yield* Effect.sleep(CHECK_AGAIN);
        yield* self.send({ _tag: 'Again' });
      }),
  },
};

export const missing: WorkersOf<typeof ItemsShape, 'Missing'> = {
  wait: {
    run: (self) =>
      Effect.gen(function* () {
        const shelf = yield* Shelf;
        const { state } = yield* self.get;
        if (state._tag === 'Missing')
          yield* shelf.said(
            `Needs ${state.tools.join(' and ')}: ${shelf.install(state.tools)}`,
            'warning',
          );
        yield* Effect.sleep(CHECK_AGAIN);
        yield* self.send({ _tag: 'Again' });
      }),
  },
};

export const open: WorkersOf<typeof ItemsShape, 'Open'> = {
  ready: {
    while: (items) => idle(items),
    run: () =>
      Effect.andThen(
        Effect.flatMap(Shelf, (shelf) => shelf.said('Ready')),
        Effect.never,
      ),
  },
};
