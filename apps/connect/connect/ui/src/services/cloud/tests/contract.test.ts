import { Effect, Fiber, Option } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Cloud, CloudUnreachable } from '../contract/index.ts';
import { cloud } from '../fake/index.ts';

type Control =
  | 'StopAnswering'
  | 'AnswerAgain'
  | 'HoldAnswers'
  | 'LetAnswersGo'
  | 'ForgetComputers';

interface Subject {
  readonly layer: Layer.Layer<Cloud>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Cloud>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('lists the Computers of the User signed in', () =>
    run(
      Effect.gen(function* () {
        const computers = yield* (yield* Cloud).computers;
        expect(computers.length).toBeGreaterThan(0);
      }),
    ));

  it('lists none for a User who never ran Connect', () =>
    run(
      Effect.gen(function* () {
        const { computers } = yield* Cloud;
        yield* control('ForgetComputers');
        expect(yield* computers).toEqual([]);
      }),
    ));

  it('fails with CloudUnreachable while it does not answer, and answers again', () =>
    run(
      Effect.gen(function* () {
        const { computers } = yield* Cloud;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(computers)).toBeInstanceOf(CloudUnreachable);
        yield* control('AnswerAgain');
        expect((yield* computers).length).toBeGreaterThan(0);
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { computers } = yield* Cloud;
        yield* control('HoldAnswers');
        const held = yield* Effect.forkChild(computers);
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('LetAnswersGo');
        expect((yield* Fiber.join(held)).length).toBeGreaterThan(0);
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([cloud]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('cloud', control, {}),
  });
});
