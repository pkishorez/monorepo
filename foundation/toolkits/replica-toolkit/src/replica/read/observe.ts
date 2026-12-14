import { Cause, Effect, Queue, Stream } from 'effect';
import type { Scope } from 'effect';
import type { SyncStatus } from '../../contract/index.js';
import { ReplicaResult } from './result.js';

export interface Observed<A> {
  readonly value: () => A;
  readonly empty: () => boolean;
  readonly status: () => SyncStatus;
  readonly listen: (tell: () => void) => () => void;
}

const changesOf = <A, E>(
  observed: Observed<A>,
  error: (cause: unknown) => E,
): Stream.Stream<ReplicaResult<A, E>> => {
  const result = () =>
    ReplicaResult.of(observed.value(), observed.status(), {
      empty: observed.empty(),
      error,
    });
  return Stream.callback<ReplicaResult<A, E>>(
    (queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const tell = () => void Queue.offerUnsafe(queue, result());
          tell();
          return observed.listen(tell);
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  ).pipe(
    Stream.changesWith(
      (left, right) => JSON.stringify(left) === JSON.stringify(right),
    ),
  );
};

const failed = <A, E>(error: E): ReplicaResult<A, E> => ({
  _tag: 'Failure',
  error,
  value: null,
  fetching: false,
  failures: 1,
});

export const observe = <A, E, R>(
  open: Effect.Effect<Observed<A>, unknown, R>,
  error: (cause: unknown) => E,
): Stream.Stream<ReplicaResult<A, E>, never, Exclude<R, Scope.Scope>> =>
  Stream.unwrap(
    open.pipe(
      Effect.map((observed) => changesOf(observed, error)),
      Effect.catchCause((cause) =>
        Effect.succeed(
          Stream.succeed(failed<A, E>(error(Cause.squash(cause)))),
        ),
      ),
    ),
  ) as Stream.Stream<ReplicaResult<A, E>, never, Exclude<R, Scope.Scope>>;

export const settled = <A, E, R>(
  results: Stream.Stream<ReplicaResult<A, E>, never, R>,
): Effect.Effect<ReplicaResult<A, E>, never, R> =>
  results.pipe(
    Stream.filter((result) => result._tag !== 'Pending' && !result.fetching),
    Stream.runHead,
    Effect.map((found) =>
      found._tag === 'Some'
        ? found.value
        : (ReplicaResult.pending as ReplicaResult<A, E>),
    ),
  );
