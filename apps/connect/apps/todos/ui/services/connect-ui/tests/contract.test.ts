import { Effect } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ConnectUi, ConnectUiUnreachable } from '../contract/index.ts';
import { connectUi } from '../fake/index.ts';

type Control = 'StopAnswering' | 'AnswerAgain' | 'ReleaseMajor';

interface Subject {
  readonly layer: Layer.Layer<ConnectUi>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, ConnectUi>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says it is the Connect UI, and compatible', () =>
    run(
      Effect.gen(function* () {
        const { name, compatibility } = yield* (yield* ConnectUi).about;
        expect({ name, compatibility }).toEqual({
          name: 'Connect UI',
          compatibility: 'compatible',
        });
      }),
    ));

  it('fails with ConnectUiUnreachable while it does not answer', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectUi;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(about)).toBeInstanceOf(ConnectUiUnreachable);
      }),
    ));

  it('answers again once it answers again', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectUi;
        yield* control('StopAnswering');
        yield* control('AnswerAgain');
        expect((yield* about).compatibility).toBe('compatible');
      }),
    ));

  it('says Todos is too old once a major is released', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* ConnectUi;
        yield* control('ReleaseMajor');
        expect((yield* about).compatibility).toBe('caller-too-old');
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([connectUi]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('connectUi', control, {}),
  });
});
