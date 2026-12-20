import { Effect, Fiber, Option, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';
import { launcher } from '../fake/index.ts';

type Control =
  | 'StopAnswering'
  | 'AnswerAgain'
  | 'ReleaseMajor'
  | 'HoldAnswers'
  | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<Launcher>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
  readonly checksWithCloud: Effect.Effect<number>;
}

const keepsTheContract = ({ layer, control, checksWithCloud }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Launcher>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says it is compatible', () =>
    run(
      Effect.gen(function* () {
        const { compatibility } = yield* (yield* Launcher).about;
        expect(compatibility).toBe('compatible');
      }),
    ));

  it('checks with Cloud each time it is asked', () =>
    run(
      Effect.gen(function* () {
        const { checkWithCloud } = yield* Launcher;
        yield* checkWithCloud;
        yield* checkWithCloud;
        expect(yield* checksWithCloud).toBe(2);
      }),
    ));

  it('fails with LauncherUnreachable while it does not answer', () =>
    run(
      Effect.gen(function* () {
        const { about, checkWithCloud } = yield* Launcher;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(about)).toBeInstanceOf(LauncherUnreachable);
        expect(yield* Effect.flip(checkWithCloud)).toBeInstanceOf(
          LauncherUnreachable,
        );
      }),
    ));

  it('answers again once it answers again', () =>
    run(
      Effect.gen(function* () {
        const { about, checkWithCloud } = yield* Launcher;
        yield* control('StopAnswering');
        yield* control('AnswerAgain');
        expect((yield* about).compatibility).toBe('compatible');
        yield* checkWithCloud;
        expect(yield* checksWithCloud).toBe(1);
      }),
    ));

  it('says Connect is too old once a major is released', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* Launcher;
        yield* control('ReleaseMajor');
        expect((yield* about).compatibility).toBe('caller-too-old');
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* Launcher;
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
  const world = FakeWorld.make([launcher]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('launcher', control, {}),
    checksWithCloud: Effect.map(
      Stream.runHead(world.fakes),
      (fakes) =>
        Schema.decodeUnknownSync(Schema.Struct({ checks: Schema.Finite }))(
          Option.getOrThrow(fakes).find(({ name }) => name === 'launcher')
            ?.value,
        ).checks,
    ),
  });
});
