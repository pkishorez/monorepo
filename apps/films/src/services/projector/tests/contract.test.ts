import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import type { Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Projector } from '../contract/index.ts';
import { projector } from '../fake/index.ts';
import { browserProjectorLayer } from '../real/index.ts';

const run = <A, E>(
  layer: Layer.Layer<Projector>,
  checks: Effect.Effect<A, E, Projector | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

const canPlay = (film: string) =>
  Effect.flatMap(Projector, (one) => one.canPlay(film));

const firstShown = Effect.gen(function* () {
  const into = document.createElement('div');
  return yield* Stream.runHead((yield* Projector).show('moves', into));
});

describe('real', () => {
  it('can play clay in any browser, and a web page only where it can be drawn', () =>
    run(
      browserProjectorLayer,
      Effect.gen(function* () {
        expect(yield* canPlay('moves')).toBe(true);
        expect(yield* canPlay('web-page')).toBe(false);
      }),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([projector]);
  const press = (control: string, payload = {}) =>
    world.control('projector', control, payload);

  it('can play clay in any browser, and a web page only where it can be drawn', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        expect(yield* canPlay('moves')).toBe(true);
        expect(yield* canPlay('web-page')).toBe(false);
        yield* press('DrawPages');
        expect(yield* canPlay('web-page')).toBe(true);
      }),
    ));

  it('opens a film stopped at its start', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        expect(yield* firstShown).toEqual(
          Option.some({ t: 0, playing: false }),
        );
      }),
    ));

  it('says why a browser without 3D opens no film', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        yield* press('Break');
        expect(Exit.isFailure(yield* Effect.exit(firstShown))).toBe(true);
      }),
    ));

  it('holds a film back until it is let go', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        yield* press('HoldFilms');
        const opening = yield* Effect.forkScoped(firstShown);
        expect(
          yield* Effect.timeoutOption(Fiber.join(opening), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetFilmsGo');
        yield* Fiber.join(opening);
      }),
    ));
});
