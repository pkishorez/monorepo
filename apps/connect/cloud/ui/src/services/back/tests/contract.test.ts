import { Effect, Exit, Fiber } from 'effect';
import type { Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Back } from '../contract/index.ts';
import { back } from '../fake/index.ts';
import { historyBackLayer } from '../real/index.ts';

const settled = Effect.sleep('40 millis');

const checks = (
  name: string,
  layer: () => Layer.Layer<Back>,
  press: Effect.Effect<unknown, unknown>,
) =>
  describe(name, () => {
    const run = <A, E>(steps: Effect.Effect<A, E, Back | Scope.Scope>) =>
      Effect.runPromise(steps.pipe(Effect.scoped, Effect.provide(layer())));

    const opened = Effect.gen(function* () {
      const one = yield* Effect.forkScoped((yield* Back).pressed);
      yield* settled;
      return one;
    });

    const isWaiting = (one: Fiber.Fiber<void>) =>
      Effect.sync(() => one.pollUnsafe() === undefined);

    it('answers what was opened last, one press at a time', () =>
      run(
        Effect.gen(function* () {
          const list = yield* opened;
          const page = yield* opened;
          yield* press;
          yield* Fiber.join(page);
          expect(yield* isWaiting(list)).toBe(true);
          yield* press;
          yield* Fiber.join(list);
        }),
      ));

    it('takes no press for what was closed another way', () =>
      run(
        Effect.gen(function* () {
          const list = yield* opened;
          const page = yield* opened;
          yield* Fiber.interrupt(page);
          yield* settled;
          expect(yield* isWaiting(list)).toBe(true);
          const other = yield* opened;
          yield* press;
          expect(Exit.isSuccess(yield* Fiber.await(other))).toBe(true);
          expect(yield* isWaiting(list)).toBe(true);
          yield* press;
          yield* Fiber.join(list);
        }),
      ));
  });

const world = FakeWorld.make([back]);

checks(
  'real',
  () => historyBackLayer,
  Effect.andThen(
    Effect.sync(() => history.back()),
    settled,
  ),
);

checks('fake', () => world.layer, world.control('back', 'PressBack', {}));

describe('real', () => {
  it('leaves the history as it found it', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { pressed } = yield* Back;
        const both = yield* Effect.forkScoped(
          Effect.all([pressed, pressed], { concurrency: 2 }),
        );
        yield* settled;
        expect(history.state).toMatchObject({ connectDepth: 2 });
        yield* Fiber.interrupt(both);
        yield* settled;
        expect(history.state?.connectDepth ?? 0).toBe(0);
      }).pipe(Effect.scoped, Effect.provide(historyBackLayer)),
    ));
});
