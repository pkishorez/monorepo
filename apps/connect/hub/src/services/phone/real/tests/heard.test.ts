import {
  Deferred,
  Effect,
  Fiber,
  Queue,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { followed } from '../heard.ts';

interface Item {
  readonly id: string;
  readonly state: string;
}

describe('following the phone’s downloads', () => {
  it('never lets a list asked for earlier overwrite a newer change to the same download', () =>
    Effect.gen(function* () {
      const asked = yield* Deferred.make<void>();
      const gate = yield* Deferred.make<void>();
      let lists = 0;
      const list = Effect.suspend(() => {
        lists += 1;
        return lists === 1
          ? Effect.succeed<ReadonlyArray<Item>>([{ id: 'b', state: 'running' }])
          : Deferred.succeed(asked, undefined).pipe(
              Effect.andThen(Deferred.await(gate)),
              Effect.as<ReadonlyArray<Item>>([
                { id: 'b', state: 'running' },
                { id: 'a', state: 'done' },
              ]),
            );
      });
      const relist = yield* Queue.unbounded<void>();
      const changes = yield* Queue.unbounded<Item>();
      const latest = yield* SubscriptionRef.make<ReadonlyArray<Item>>([]);
      const following = yield* Effect.forkChild(
        Stream.runForEach(
          followed(list, Stream.fromQueue(relist), Stream.fromQueue(changes)),
          (all) => SubscriptionRef.set(latest, all),
        ),
      );
      const until = (test: (all: ReadonlyArray<Item>) => boolean) =>
        SubscriptionRef.changes(latest).pipe(
          Stream.filter(test),
          Stream.runHead,
        );

      yield* until((all) => all.some(({ id }) => id === 'b'));
      yield* Queue.offer(relist, undefined);
      yield* Deferred.await(asked);
      yield* Queue.offer(changes, { id: 'b', state: 'done' });
      yield* until((all) =>
        all.some(({ id, state }) => id === 'b' && state === 'done'),
      );
      yield* Deferred.succeed(gate, undefined);
      const after = yield* until((all) => all.some(({ id }) => id === 'a'));
      yield* Fiber.interrupt(following);

      expect(after._tag === 'Some' ? after.value : []).toEqual([
        { id: 'a', state: 'done' },
        { id: 'b', state: 'done' },
      ]);
    }).pipe(Effect.runPromise));

  it('lets a list replace what was heard before it was asked for, and drop what is gone', () =>
    Effect.gen(function* () {
      let lists = 0;
      const list = Effect.sync((): ReadonlyArray<Item> => {
        lists += 1;
        return lists === 1
          ? [{ id: 'first', state: 'done' }]
          : [{ id: 'b', state: 'done' }];
      });
      const relist = yield* Queue.unbounded<void>();
      const changes = yield* Queue.unbounded<Item>();
      const latest = yield* SubscriptionRef.make<ReadonlyArray<Item>>([]);
      const following = yield* Effect.forkChild(
        Stream.runForEach(
          followed(list, Stream.fromQueue(relist), Stream.fromQueue(changes)),
          (all) => SubscriptionRef.set(latest, all),
        ),
      );
      const until = (test: (all: ReadonlyArray<Item>) => boolean) =>
        SubscriptionRef.changes(latest).pipe(
          Stream.filter(test),
          Stream.runHead,
        );

      yield* until((all) => all.length === 1);
      yield* Queue.offer(changes, { id: 'gone', state: 'running' });
      yield* Queue.offer(changes, { id: 'b', state: 'running' });
      yield* until((all) => all.length === 3);
      yield* Queue.offer(relist, undefined);
      const after = yield* until(
        (all) => all.length === 1 && all[0]?.state === 'done',
      );
      yield* Fiber.interrupt(following);

      expect(after._tag === 'Some' ? after.value : []).toEqual([
        { id: 'b', state: 'done' },
      ]);
    }).pipe(Effect.runPromise));
});
