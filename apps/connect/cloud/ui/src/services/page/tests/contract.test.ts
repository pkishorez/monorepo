import { Effect, Option, Stream } from 'effect';
import { expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Page } from '../contract/index.ts';
import { page } from '../fake/index.ts';

it('counts how often the page was reloaded', () => {
  const world = FakeWorld.make([page]);
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* (yield* Page).reload;
      const fakes = Option.getOrThrow(yield* Stream.runHead(world.fakes));
      expect(fakes.find(({ name }) => name === 'page')?.value).toEqual({
        reloads: 1,
      });
    }).pipe(Effect.provide(world.layer)),
  );
});
