import { Effect, Queue, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';

export interface ChangeFeed<A, E, R> {
  readonly page: (after: string | null) => Effect.Effect<
    {
      readonly items: ReadonlyArray<Entity<A>>;
      readonly hasMore: boolean;
    },
    E,
    R
  >;
  readonly notices: Stream.Stream<Entity<A>>;
}

export const changesAfter = <A, E, R>(
  feed: ChangeFeed<A, E, R>,
  after: string | null,
): Effect.Effect<ReadonlyArray<Entity<A>>, E, R> =>
  Effect.gen(function* () {
    const read: Array<Entity<A>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* feed.page(cursor);
      read.push(...items);
      const last = items.at(-1);
      if (!hasMore || last === undefined) return read;
      cursor = last.meta._u;
    }
  });

export const liveChanges = <A, E, R>(
  feed: ChangeFeed<A, E, R>,
  after: string | null,
): Stream.Stream<ReadonlyArray<Entity<A>>, E, R> =>
  Stream.unwrap(
    Effect.gen(function* () {
      const heard = yield* Queue.unbounded<Entity<A>>();
      yield* Effect.forkScoped(
        Stream.runForEach(feed.notices, (notice) => Queue.offer(heard, notice)),
        { startImmediately: true },
      );
      const caughtUp = yield* changesAfter(feed, after);
      return Stream.concat(
        Stream.succeed(caughtUp),
        Stream.map(Stream.fromQueue(heard), (notice) => [notice]),
      );
    }),
  );
