import { Effect, Fiber, Option } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';
import type { ComputerSaid } from '../contract/index.ts';
import { cloud } from '../fake/index.ts';

type Control =
  | 'StopAnswering'
  | 'AnswerAgain'
  | 'ReleaseMajor'
  | 'StopComputer'
  | 'HoldAnswers'
  | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<Cloud>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const online: ComputerSaid = {
  computerId: 'ada-macbook',
  name: 'Ada-MacBook',
  connectVersion: '1.4.0',
  status: { _tag: 'Online', address: 'https://ada.trycloudflare.com' },
};

const offline: ComputerSaid = {
  ...online,
  status: { _tag: 'Offline', why: 'The tunnel did not open' },
};

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Cloud>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says it is compatible', () =>
    run(
      Effect.gen(function* () {
        const { compatibility } = yield* (yield* Cloud).about;
        expect(compatibility).toBe('compatible');
      }),
    ));

  it('takes what a Computer says, Online or Offline', () =>
    run(
      Effect.gen(function* () {
        const { updateComputer } = yield* Cloud;
        yield* updateComputer(online);
        yield* updateComputer(offline);
      }),
    ));

  it('fails with CloudUnreachable while it does not answer', () =>
    run(
      Effect.gen(function* () {
        const { about, updateComputer } = yield* Cloud;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(about)).toBeInstanceOf(CloudUnreachable);
        expect(yield* Effect.flip(updateComputer(online))).toBeInstanceOf(
          CloudUnreachable,
        );
      }),
    ));

  it('answers again once it answers again', () =>
    run(
      Effect.gen(function* () {
        const { about, updateComputer } = yield* Cloud;
        yield* control('StopAnswering');
        yield* control('AnswerAgain');
        expect((yield* about).compatibility).toBe('compatible');
        yield* updateComputer(online);
      }),
    ));

  it('says Connect is too old once a major is released', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* Cloud;
        yield* control('ReleaseMajor');
        expect((yield* about).compatibility).toBe('caller-too-old');
      }),
    ));

  it('fails with CloudRefused once the Computer is stopped', () =>
    run(
      Effect.gen(function* () {
        const { about, updateComputer } = yield* Cloud;
        yield* updateComputer(online);
        yield* control('StopComputer');
        expect(yield* Effect.flip(updateComputer(online))).toBeInstanceOf(
          CloudRefused,
        );
        expect(yield* Effect.flip(updateComputer(offline))).toBeInstanceOf(
          CloudRefused,
        );
        expect((yield* about).compatibility).toBe('compatible');
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* Cloud;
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
  const world = FakeWorld.make([cloud]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('cloud', control, {}),
  });
});
