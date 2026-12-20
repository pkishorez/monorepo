import { Effect, Fiber, Option } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';
import { connectServer } from '../fake/index.ts';

type Control =
  | 'StopAnswering'
  | 'AnswerAgain'
  | 'ReleaseMajor'
  | 'HoldAnswers'
  | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<ConnectServer>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, ConnectServer>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says it is compatible', () =>
    run(
      Effect.gen(function* () {
        const { compatibility } = yield* (yield* ConnectServer).about;
        expect(compatibility).toBe('compatible');
      }),
    ));

  it('fails with ConnectServerUnreachable while it does not answer', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectServer;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(about)).toBeInstanceOf(
          ConnectServerUnreachable,
        );
      }),
    ));

  it('answers again once it answers again', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectServer;
        yield* control('StopAnswering');
        yield* control('AnswerAgain');
        expect((yield* about).compatibility).toBe('compatible');
      }),
    ));

  it('says the Connect UI is too old once a major is released', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectServer;
        yield* control('ReleaseMajor');
        expect((yield* about).compatibility).toBe('caller-too-old');
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectServer;
        yield* control('HoldAnswers');
        const held = yield* Effect.forkChild(about);
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('LetAnswersGo');
        expect((yield* Fiber.join(held)).compatibility).toBe('compatible');
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([connectServer]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('connectServer', control, {}),
  });
});
