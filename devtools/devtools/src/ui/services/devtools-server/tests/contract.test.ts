import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { DevtoolsServer } from '../contract/index.js';
import { devtoolsServer } from '../fake/index.js';

const world = FakeWorld.make([devtoolsServer]);

const run = <A, E>(checks: Effect.Effect<A, E, DevtoolsServer | Scope.Scope>) =>
  Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(world.layer)));

const press = (control: string, payload: unknown = {}) =>
  world.control('devtoolsServer', control, payload);

const names = Effect.flatMap(DevtoolsServer, ({ sessions }) =>
  Effect.map(Stream.runHead(sessions), (head) =>
    Option.getOrThrow(head).map(({ name, status, leftAt }) => ({
      name,
      status,
      waiting: leftAt !== null,
    })),
  ),
);

describe('fake', () => {
  it('lists each Kabuki Session that dials, waits for one that drops, and leaves out one gone', () =>
    run(
      Effect.gen(function* () {
        expect(yield* names).toEqual([]);
        yield* press('OpenSession', { name: 'swift-raven', app: 'shop' });
        yield* press('OpenSession', { name: 'calm-otter', app: 'hybrid' });
        yield* press('LoseSession', { name: 'swift-raven' });
        expect(yield* names).toEqual([
          { name: 'swift-raven', status: 'Reconnecting', waiting: true },
          { name: 'calm-otter', status: 'Connected', waiting: false },
        ]);
        yield* press('BringBackSession', { name: 'swift-raven' });
        expect(yield* names).toEqual([
          { name: 'swift-raven', status: 'Connected', waiting: false },
          { name: 'calm-otter', status: 'Connected', waiting: false },
        ]);
        yield* press('LoseSession', { name: 'calm-otter' });
        yield* press('GoneSession', { name: 'calm-otter' });
        expect(yield* names).toEqual([
          { name: 'swift-raven', status: 'Connected', waiting: false },
        ]);
      }),
    ));

  it('fails when DevTools stops running', () =>
    run(
      Effect.gen(function* () {
        yield* press('StopAnswering');
        expect(Exit.isFailure(yield* Effect.exit(names))).toBe(true);
      }),
    ));

  it('holds the list back until it is let go', () =>
    run(
      Effect.gen(function* () {
        yield* press('HoldAnswers');
        const listing = yield* Effect.forkScoped(names);
        expect(
          yield* Effect.timeoutOption(Fiber.join(listing), '50 millis'),
        ).toEqual(Option.none());
        yield* press('Answer');
        expect(yield* Fiber.join(listing)).toEqual([]);
      }),
    ));
});
