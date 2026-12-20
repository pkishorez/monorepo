import { Effect, Fiber, Option } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';
import { connectServer } from '../fake/index.ts';

type Control = 'StopAnswering' | 'AnswerAgain' | 'HoldAnswers' | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<ConnectServer>;
  readonly at: { readonly address: string; readonly key: string };
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, at, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, ConnectServer>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says hello', () =>
    run(
      Effect.gen(function* () {
        expect(yield* (yield* ConnectServer).hello(at)).toMatch(/^Hello from /);
      }),
    ));

  it('fails with ConnectServerUnreachable while it does not answer, and answers again', () =>
    run(
      Effect.gen(function* () {
        const { hello } = yield* ConnectServer;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(hello(at))).toBeInstanceOf(
          ConnectServerUnreachable,
        );
        yield* control('AnswerAgain');
        expect(yield* hello(at)).toMatch(/^Hello from /);
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { hello } = yield* ConnectServer;
        yield* control('HoldAnswers');
        const held = yield* Effect.forkChild(hello(at));
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('LetAnswersGo');
        expect(yield* Fiber.join(held)).toMatch(/^Hello from /);
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([connectServer]);
  keepsTheContract({
    layer: world.layer,
    at: { address: 'http://fake', key: 'fake' },
    control: (control) => world.control('connectServer', control, {}),
  });
});
