import type { Effect } from 'effect';
import { Stream } from 'effect';
import type { DataEntry } from '@kestack/kabuki/types';
import { ReplicaResult } from '@kestack/replica-toolkit';

interface Asked<Args, A, E, R> {
  readonly effect: {
    readonly stream: (
      args: Args,
    ) => Stream.Stream<ReplicaResult<A, E>, never, R>;
  };
}

export const keeping = <Held, Args, A, E, R>(
  single: Asked<Args, A, E, R>,
  argsOf: (held: Held) => Args | null,
) => ({
  args: argsOf,
  read: ({
    args,
    set,
  }: {
    readonly args: Args | null;
    readonly set: (value: ReplicaResult<A, E>) => Effect.Effect<void>;
  }): Effect.Effect<void, never, R> =>
    args === null
      ? set(ReplicaResult.pending as ReplicaResult<A, E>)
      : single.effect.stream(args).pipe(
          Stream.filter(({ _tag }) => _tag !== 'Pending'),
          Stream.runForEach(set),
        ),
});

type Entry<A, E> = DataEntry<ReplicaResult<A, E>, ReplicaResult<A, E>>;

export interface Answer<A, E> {
  readonly value: A | null;
  readonly problem: E | null;
  readonly waiting: boolean;
}

const isWaiting = ({ status, value }: Entry<unknown, unknown>) =>
  status !== 'ready' || value._tag === 'Pending';

const refusalOf = <E>({ status, value }: Entry<unknown, E>): E | null =>
  status === 'ready' && value._tag === 'Failure' ? value.error : null;

export const answeredIn = <A, E>(
  kept: { readonly value: ReplicaResult<A, E> } | undefined,
): A | null =>
  kept === undefined || kept.value._tag === 'Pending' ? null : kept.value.value;

export const answerOf = <A, E>(entry: Entry<A, E>): Answer<A, E> => ({
  value: answeredIn(entry),
  problem: refusalOf(entry),
  waiting: isWaiting(entry),
});
