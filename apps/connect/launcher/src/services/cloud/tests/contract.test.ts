import { Effect, Fiber, Option } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { signIn } from '@kestack/auth-toolkit/fake';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  Cloud,
  CloudRefused,
  CloudUnreachable,
  LauncherTooOld,
  SignInRefused,
} from '../contract/index.ts';
import type { CheckIn } from '../contract/index.ts';
import { cloud } from '../fake/index.ts';

type Control =
  | ['network', 'GoOffline' | 'ComeBack']
  | [
      'signIn',
      'SignInElsewhere',
      { readonly email: string; readonly name: string },
    ]
  | ['cloud', 'ChooseConnect', { readonly version: string }]
  | [
      'cloud',
      (
        | 'NeedNewerLauncher'
        | 'ReleaseMajor'
        | 'StopComputers'
        | 'RefuseCheckIns'
        | 'LoseSignInChecks'
        | 'HoldAnswers'
        | 'LetAnswersGo'
      ),
    ];

interface Subject {
  readonly layer: Layer.Layer<Cloud>;
  readonly control: (...control: Control) => Effect.Effect<unknown, string>;
}

const said: CheckIn = {
  computerId: 'ada-macbook',
  launcherVersion: '1.0.0',
  problem: null,
};

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Cloud>) =>
    Effect.runPromise(Effect.provide(checks, layer));
  const signedIn = control('signIn', 'SignInElsewhere', {
    email: 'ada@kestack.test',
    name: 'Ada',
  });

  it('says the Launcher is compatible', () =>
    run(
      Effect.gen(function* () {
        expect(yield* (yield* Cloud).check).toBe(
          'Launcher is compatible with Cloud 1.0',
        );
      }),
    ));

  it('fails with LauncherTooOld once a major is released', () =>
    run(
      Effect.gen(function* () {
        const { check } = yield* Cloud;
        yield* control('cloud', 'ReleaseMajor');
        expect(yield* Effect.flip(check)).toBeInstanceOf(LauncherTooOld);
      }),
    ));

  it('fails with CloudUnreachable while there is no internet', () =>
    run(
      Effect.gen(function* () {
        const { check, checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('network', 'GoOffline');
        expect(yield* Effect.flip(check)).toBeInstanceOf(CloudUnreachable);
        expect(yield* Effect.flip(checkIn(said))).toBeInstanceOf(
          CloudUnreachable,
        );
      }),
    ));

  it('answers again once the internet is back', () =>
    run(
      Effect.gen(function* () {
        const { check, checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('network', 'GoOffline');
        yield* control('network', 'ComeBack');
        yield* check;
        expect((yield* checkIn(said))._tag).toBe('Run');
      }),
    ));

  it('fails with SignInRefused while nobody is signed in', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        expect(yield* Effect.flip(checkIn(said))).toBeInstanceOf(SignInRefused);
      }),
    ));

  it('answers Run with the Connect the User chose', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('cloud', 'ChooseConnect', { version: '1.5.0' });
        const answer = yield* checkIn(said);
        expect(answer._tag === 'Run' && answer.connect.version).toBe('1.5.0');
      }),
    ));

  it('answers Run with a newer Launcher once the Connect chosen needs one', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        const before = yield* checkIn(said);
        yield* control('cloud', 'NeedNewerLauncher');
        const after = yield* checkIn(said);
        expect(after._tag === 'Run' && after.launcher).not.toBe(
          before._tag === 'Run' && before.launcher,
        );
      }),
    ));

  it('answers Stop to the sign-in that was stopped, until a new sign-in', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        yield* checkIn(said);
        yield* control('cloud', 'StopComputers');
        expect((yield* checkIn(said))._tag).toBe('Stop');
        expect((yield* checkIn(said))._tag).toBe('Stop');
        yield* control('signIn', 'SignInElsewhere', {
          email: 'grace@kestack.test',
          name: 'Grace',
        });
        expect((yield* checkIn(said))._tag).toBe('Run');
      }),
    ));

  it('fails with CloudRefused while it refuses the sign-in to check in', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('cloud', 'RefuseCheckIns');
        expect(yield* Effect.flip(checkIn(said))).toBeInstanceOf(CloudRefused);
      }),
    ));

  it('fails with CloudUnreachable while it cannot check the sign-in', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('cloud', 'LoseSignInChecks');
        expect(yield* Effect.flip(checkIn(said))).toBeInstanceOf(
          CloudUnreachable,
        );
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { checkIn } = yield* Cloud;
        yield* signedIn;
        yield* control('cloud', 'HoldAnswers');
        const held = yield* Effect.forkChild(checkIn(said));
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('cloud', 'LetAnswersGo');
        expect((yield* Fiber.join(held))._tag).toBe('Run');
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([...cliPlatform, signIn(), cloud]);
  keepsTheContract({
    layer: world.layer,
    control: (...[fake, control, payload]) =>
      world.control(fake, control, payload ?? {}),
  });
});
