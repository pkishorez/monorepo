import { Effect, Fiber, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Address } from '@kestack/connect-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { address } from '../fakes/parts/index.ts';

const APP = ['/', '/apps/library'];

const VIDEO = [...APP, '/apps/library/ada/Videos/zoo'];

const CHATS = ['/', '/assistant/ada'];

type Presses = (control: 'PressBack' | 'PressForward') => Effect.Effect<void>;

const run = (
  uses: (
    service: Address['Service'],
    presses: Presses,
    went: ReadonlyArray<string>,
  ) => Effect.Effect<void, never, Scope.Scope>,
  opensAt = '/',
) => {
  const world = FakeWorld.make([address]);
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* Effect.orDie(
        world.control('address', 'OpenLink', { address: opensAt }),
      );
      const service = yield* Address;
      const went: Array<string> = [];
      yield* service.moves.pipe(
        Stream.runForEach((to) => Effect.sync(() => went.push(to))),
        Effect.forkScoped({ startImmediately: true }),
      );
      yield* uses(
        service,
        (control) =>
          world
            .control('address', control, {})
            .pipe(Effect.orDie, Effect.andThen(Effect.sleep('1 millis'))),
        went,
      );
    }).pipe(Effect.provide(world.layer), Effect.scoped),
  );
};

describe('Address, as the fake one does it', () => {
  it('puts what is above a link under it, so Back goes up, and Forward returns', () =>
    run(
      (service, presses, went) =>
        Effect.gen(function* () {
          expect(yield* service.now).toBe(VIDEO[2]);
          yield* service.show(VIDEO);
          yield* presses('PressBack');
          yield* service.show(APP);
          yield* presses('PressBack');
          yield* presses('PressForward');
          expect(went).toEqual(['/apps/library', '/', '/apps/library']);
        }),
      VIDEO[2],
    ));

  it('leaves nothing of one tab under another', () =>
    run((service, presses, went) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        yield* service.show(CHATS);
        yield* presses('PressForward');
        yield* presses('PressBack');
        expect(went).toEqual(['/']);
      }),
    ));

  it('gives Back to what is held first, and stays', () =>
    run((service, presses, went) =>
      Effect.gen(function* () {
        yield* service.show(APP);
        const drawer = yield* Effect.forkScoped(service.untilBack, {
          startImmediately: true,
        });
        yield* presses('PressBack');
        yield* Fiber.join(drawer);
        expect(went).toEqual([]);
        yield* presses('PressBack');
        expect(went).toEqual(['/']);
      }),
    ));
});
