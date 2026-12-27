import { Effect, Exit, Fiber, Layer, Option, Queue, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '@kestack/plugin-downloads';
import type { Download } from '@kestack/plugin-downloads';
import { downloads } from '@kestack/plugin-downloads/fake';
import { ConnectUiCode } from '../contract/index.ts';
import { keptConnectUiCodeLayer } from '../real/index.ts';

const code = (account: string, sha256: string) =>
  Effect.flatMap(ConnectUiCode, ({ get }) =>
    get({
      folder: `account/${account}`,
      sha256,
      url: `https://cloud.test/${sha256}.mjs`,
    }),
  );

const kept = Effect.flatMap(Downloads, ({ list }) =>
  Effect.map(Stream.runHead(list), (all) =>
    Option.getOrThrow(all).map(({ id }) => id),
  ),
);

it('keeps the one file each account is on, and opens it with Cloud away', () => {
  const world = FakeWorld.make([downloads]);
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* code('ada', 'one');
      yield* code('grace', 'one');
      yield* code('ada', 'two');
      expect(yield* kept).toEqual([
        'account/grace/connect-ui/one',
        'account/ada/connect-ui/two',
      ]);
      yield* world.control('downloads', 'BreakDownloads', {});
      const blob = yield* code('ada', 'two');
      expect(yield* Effect.promise(() => blob.text())).toContain('/two.mjs');
      expect(Exit.isFailure(yield* Effect.exit(code('ada', 'three')))).toBe(
        true,
      );
    }).pipe(
      Effect.provide(
        keptConnectUiCodeLayer.pipe(Layer.provideMerge(world.layer)),
      ),
    ),
  );
});

it('waits for a slow download, and gives up on one that brings nothing', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const lists = yield* Queue.unbounded<ReadonlyArray<Download>>();
      const world = FakeWorld.make([downloads]);
      const slow = Layer.effect(Downloads)(
        Effect.map(Downloads, (fake) => ({
          ...fake,
          list: Stream.fromQueue(lists),
        })),
      ).pipe(Layer.provide(world.layer));
      const asked = yield* code('ada', 'one').pipe(
        Effect.provide(keptConnectUiCodeLayer.pipe(Layer.provide(slow))),
        Effect.exit,
        Effect.forkChild,
      );
      const arrived = (done: number) =>
        Effect.andThen(
          Queue.offer(lists, [
            {
              id: 'account/ada/connect-ui/one',
              url: 'https://cloud.test/one.mjs',
              title: 'Connect',
              status: { _tag: 'Downloading', done, total: 100 },
            },
          ]),
          TestClock.adjust('50 seconds'),
        );
      yield* arrived(1);
      yield* arrived(2);
      yield* arrived(3);
      expect(asked.pollUnsafe()).toBeUndefined();
      yield* arrived(3);
      expect(Exit.isFailure(yield* Fiber.join(asked))).toBe(true);
    }).pipe(Effect.provide(TestClock.layer()), Effect.scoped),
  ));
