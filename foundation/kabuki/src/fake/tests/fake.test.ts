import { Effect, Fiber, Schema, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Fake } from '../index.ts';

const Held = Schema.Struct({ held: Schema.Boolean, answer: Schema.Finite });

describe('Fake.until', () => {
  it('gives the state at once when it already holds', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const state = yield* SubscriptionRef.make<typeof Held.Type>({
          held: false,
          answer: 1,
        });
        expect(yield* Fake.until(state, ({ held }) => !held)).toEqual({
          held: false,
          answer: 1,
        });
      }),
    ));

  it('waits until a change makes it hold, and gives the state then', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const state = yield* SubscriptionRef.make<typeof Held.Type>({
          held: true,
          answer: 1,
        });
        const waiting = yield* Effect.forkChild(
          Fake.until(state, ({ held }) => !held),
        );
        yield* SubscriptionRef.set(state, { held: true, answer: 2 });
        expect(waiting.pollUnsafe()).toBeUndefined();
        yield* SubscriptionRef.set(state, { held: false, answer: 3 });
        expect(yield* Fiber.join(waiting)).toEqual({ held: false, answer: 3 });
      }),
    ));
});
