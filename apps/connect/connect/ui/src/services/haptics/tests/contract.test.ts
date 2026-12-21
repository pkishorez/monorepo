import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import type { Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Haptics } from '../contract/index.ts';
import { haptics } from '../fake/index.ts';
import { deviceHapticsLayer } from '../real/index.ts';

const run = <A, E>(
  layer: Layer.Layer<Haptics>,
  checks: Effect.Effect<A, E, Haptics | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

describe('real', () => {
  it('says why a device with nothing to feel plays no haptic', () =>
    run(
      deviceHapticsLayer,
      Effect.gen(function* () {
        const tried = yield* Effect.exit((yield* Haptics).play('light'));
        expect(Exit.isFailure(tried)).toBe(true);
      }),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([haptics]);
  const press = (control: string) => world.control('haptics', control, {});
  const played = Effect.map(
    Stream.runHead(world.fakes),
    (fakes) =>
      Option.getOrThrow(fakes).find(({ name }) => name === 'haptics')?.value,
  );

  it('plays a haptic', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        yield* (yield* Haptics).play('success');
        expect(yield* played).toMatchObject({ played: ['success'] });
      }),
    ));

  it('says why a device with nothing to feel plays no haptic', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        yield* press('TakeHapticsAway');
        const tried = yield* Effect.exit((yield* Haptics).play('light'));
        expect(Exit.isFailure(tried)).toBe(true);
      }),
    ));

  it('holds a haptic back until it is let go', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        yield* press('HoldHaptics');
        const playing = yield* Effect.forkScoped(
          (yield* Haptics).play('heavy'),
        );
        expect(
          yield* Effect.timeoutOption(Fiber.join(playing), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetHapticsGo');
        yield* Fiber.join(playing);
      }),
    ));
});
