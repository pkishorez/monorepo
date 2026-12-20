import { Effect, Exit, Fiber, Option, Scope } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ConnectProcess } from '../contract/index.ts';
import type { ConnectProgram } from '../contract/index.ts';
import { connectProcess } from '../fake/index.ts';

type Control =
  | 'Crash'
  | 'BreakEveryStart'
  | 'StartWell'
  | 'HoldAnswers'
  | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<ConnectProcess>;
  readonly program: ConnectProgram;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, program, control }: Subject) => {
  const run = <A, E>(
    checks: Effect.Effect<A, E, ConnectProcess | Scope.Scope>,
  ) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

  it('keeps Connect running until it ends', () =>
    run(
      Effect.gen(function* () {
        const { ended } = yield* (yield* ConnectProcess).start(program);
        expect(yield* Effect.timeoutOption(ended, '50 millis')).toEqual(
          Option.none(),
        );
      }),
    ));

  it('says why once Connect crashes', () =>
    run(
      Effect.gen(function* () {
        const { ended } = yield* (yield* ConnectProcess).start(program);
        yield* control('Crash');
        expect(yield* ended).not.toBe('');
      }),
    ));

  it('ends every Connect at once while every start breaks', () =>
    run(
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* control('BreakEveryStart');
        expect(yield* (yield* start(program)).ended).not.toBe('');
      }),
    ));

  it('keeps Connect running again once it starts well', () =>
    run(
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* control('BreakEveryStart');
        yield* control('StartWell');
        const { ended } = yield* start(program);
        expect(yield* Effect.timeoutOption(ended, '50 millis')).toEqual(
          Option.none(),
        );
      }),
    ));

  it('runs one Connect at a time: a second start waits for the first to stop', () =>
    run(
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        const first = yield* Scope.make();
        yield* Effect.provideService(start(program), Scope.Scope, first);
        const second = Effect.scoped(start(program));
        expect(yield* Effect.timeoutOption(second, '50 millis')).toEqual(
          Option.none(),
        );
        yield* Scope.close(first, Exit.void);
        expect(
          Option.isSome(yield* Effect.timeoutOption(second, '1 second')),
        ).toBe(true);
      }),
    ));

  it('starts Connect again once the one before it is stopped', () =>
    run(
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* Effect.scoped(start(program));
        const { ended } = yield* start(program);
        expect(yield* Effect.timeoutOption(ended, '50 millis')).toEqual(
          Option.none(),
        );
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* control('HoldAnswers');
        const held = yield* Effect.forkChild(start(program));
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('LetAnswersGo');
        const { ended } = yield* Fiber.join(held);
        expect(yield* Effect.timeoutOption(ended, '50 millis')).toEqual(
          Option.none(),
        );
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([connectProcess]);
  keepsTheContract({
    layer: world.layer,
    program: { file: 'connect-server.mjs', env: {} },
    control: (control) => world.control('connectProcess', control, {}),
  });
});
