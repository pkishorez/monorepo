import { Deferred, Effect, Fiber, Layer, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { run } from '../../tables/tests/fixtures.js';

describe('observe', () => {
  it('compares results that hold decoded bigint values', () =>
    run(
      Effect.gen(function* () {
        const asked = Deferred.makeUnsafe<void>();
        const give = Deferred.makeUnsafe<{ readonly amount: bigint }>();
        const Balance = Replica.single('balance', {
          schema: Schema.Struct({ amount: Schema.BigIntFromString }),
          fetch: () => Deferred.await(give),
        });
        const app = yield* Layer.build(
          Balance.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        const reader = yield* Effect.forkChild(
          Balance.effect.stream({}).pipe(
            Stream.tap(() => Deferred.succeed(asked, undefined)),
            Stream.filter((result) => result._tag === 'Success'),
            Stream.take(1),
            Stream.runCollect,
            Effect.provide(app),
          ),
        );
        yield* Deferred.await(asked);
        yield* Deferred.succeed(give, { amount: 12n });
        const exit = yield* Effect.exit(Fiber.join(reader));
        expect(exit).toMatchObject({ _tag: 'Success' });
        if (exit._tag === 'Success')
          expect(exit.value[0]?.value).toEqual({ amount: 12n });
      }),
    ));
});
