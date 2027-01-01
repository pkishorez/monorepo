import { Effect, Fiber, Stream } from 'effect';
import { expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Pointer } from '../contract/index.ts';
import { pointer } from '../fake/index.ts';

it('Pointer says what is used now, and each time that changes', () => {
  const world = FakeWorld.make([pointer]);
  return Effect.runPromise(
    Effect.gen(function* () {
      const { isTouch } = yield* Pointer;
      const said = yield* isTouch.pipe(
        Stream.take(2),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.sleep('1 millis');
      yield* Effect.orDie(world.control('pointer', 'UseFinger', {}));
      expect([...(yield* Fiber.join(said))]).toEqual([false, true]);
    }).pipe(Effect.provide(world.layer), Effect.scoped),
  );
});
