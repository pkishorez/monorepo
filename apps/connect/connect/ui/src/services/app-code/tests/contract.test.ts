import { Effect, Exit, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '@kestack/plugin-downloads';
import { downloads } from '@kestack/plugin-downloads/fake';
import { AppCode } from '../contract/index.ts';
import { keptAppCodeLayer } from '../real/index.ts';

const code = (sha256: string) =>
  Effect.flatMap(AppCode, ({ get }) =>
    get({
      folder: 'account/ada/app/todos',
      name: 'Todos',
      ui: { url: `https://cloud.test/files/${sha256}.mjs`, sha256 },
    }),
  );

const kept = Effect.flatMap(Downloads, ({ list }) =>
  Effect.map(Stream.runHead(list), (all) =>
    Option.getOrThrow(all).map(({ id }) => id),
  ),
);

const run = <A, E>(
  checks: (
    cloudGoesAway: Effect.Effect<unknown>,
  ) => Effect.Effect<A, E, AppCode | Downloads>,
) => {
  const world = FakeWorld.make([downloads]);
  return Effect.runPromise(
    Effect.provide(
      checks(Effect.orDie(world.control('downloads', 'BreakDownloads', {}))),
      keptAppCodeLayer.pipe(Layer.provideMerge(world.layer)),
    ),
  );
};

describe('AppCode', () => {
  it('keeps one file of an App, and opens it with Cloud away', () =>
    run((cloudGoesAway) =>
      Effect.gen(function* () {
        yield* code('one');
        yield* code('two');
        expect(yield* kept).toEqual(['account/ada/app/todos/code/two']);
        yield* cloudGoesAway;
        expect((yield* code('two')).size).toBeGreaterThan(0);
      }),
    ));

  it('says why a file could not be downloaded, and keeps the one it has', () =>
    run((cloudGoesAway) =>
      Effect.gen(function* () {
        yield* code('one');
        yield* cloudGoesAway;
        const failed = yield* Effect.flip(code('two'));
        expect(failed.message).toBe('The file broke off');
        expect(Exit.isSuccess(yield* Effect.exit(code('one')))).toBe(true);
      }),
    ));
});
