import { Effect, Fiber, Option } from 'effect';
import type { Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Tunnel, TunnelFailed } from '../contract/index.ts';
import { tunnel } from '../fake/index.ts';

type Control =
  | 'Drop'
  | 'BreakOpening'
  | 'OpenWell'
  | 'HoldAnswers'
  | 'LetAnswersGo';

interface Subject {
  readonly layer: Layer.Layer<Tunnel>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const QUICK_TUNNEL = /^https:\/\/[-a-z0-9]+\.trycloudflare\.com$/;

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Tunnel | Scope.Scope>) =>
    Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

  it('opens a tunnel at a quick tunnel address', () =>
    run(
      Effect.gen(function* () {
        const { address } = yield* (yield* Tunnel).open;
        expect(address).toMatch(QUICK_TUNNEL);
      }),
    ));

  it('stays open until it is dropped', () =>
    run(
      Effect.gen(function* () {
        const { closed } = yield* (yield* Tunnel).open;
        expect(yield* Effect.timeoutOption(closed, '50 millis')).toEqual(
          Option.none(),
        );
      }),
    ));

  it('says why once it is dropped', () =>
    run(
      Effect.gen(function* () {
        const { closed } = yield* (yield* Tunnel).open;
        yield* control('Drop');
        expect(yield* closed).not.toBe('');
      }),
    ));

  it('fails with TunnelFailed while opening is broken', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* Tunnel;
        yield* control('BreakOpening');
        expect(yield* Effect.flip(open)).toBeInstanceOf(TunnelFailed);
      }),
    ));

  it('opens again once opening works again', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* Tunnel;
        yield* control('BreakOpening');
        yield* control('OpenWell');
        expect((yield* open).address).toMatch(QUICK_TUNNEL);
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* Tunnel;
        yield* control('HoldAnswers');
        const held = yield* Effect.forkChild(open);
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        yield* control('LetAnswersGo');
        expect((yield* Fiber.join(held)).address).toMatch(QUICK_TUNNEL);
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([tunnel]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('tunnel', control, {}),
  });
});
