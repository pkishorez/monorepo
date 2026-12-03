import { Effect, PubSub, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { QueryPage } from '@kestack/std-toolkit/db';

export type Read<T> = (
  after: Entity<T> | null,
) => Effect.Effect<QueryPage<Entity<T>>>;

export const everyAfter = <T>(read: Read<T>, after: Entity<T> | null) =>
  Effect.gen(function* () {
    const found: Array<Entity<T>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* read(cursor);
      found.push(...items);
      cursor = items.at(-1) ?? cursor;
      if (!hasMore || items.length === 0) return found;
    }
  });

export const feedOf =
  <T>(read: Read<T>, changed: PubSub.PubSub<void>) =>
  (after: Entity<T> | null): Stream.Stream<ReadonlyArray<Entity<T>>> =>
    Stream.unwrap(
      Effect.map(PubSub.subscribe(changed), (subscription) => {
        let cursor = after;
        const next = Effect.suspend(() =>
          Effect.map(everyAfter(read, cursor), (items) => {
            cursor = items.at(-1) ?? cursor;
            return items;
          }),
        );
        return Stream.concat(
          Stream.fromEffect(next),
          Stream.fromSubscription(subscription).pipe(
            Stream.mapEffect(() => next),
            Stream.filter((items) => items.length > 0),
          ),
        );
      }),
    );
