import { Effect, Layer, SubscriptionRef } from 'effect';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { describe, expect, it } from 'vitest';

import { Reviews } from '../contract/index.js';
import { reviewsLayer } from '../real/index.js';

const [, , , database] = cliPlatform;

const using = <A, E>(
  use: (reviews: Reviews['Service']) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    const state = yield* SubscriptionRef.make(database.initial);
    return yield* Effect.flatMap(Reviews, use).pipe(
      Effect.provide(reviewsLayer.pipe(Layer.provide(database.layer(state)))),
    );
  }).pipe(Effect.scoped, Effect.runPromise);

describe('Reviews', () => {
  it('keeps a mark per file of a review, and changes it in place', () =>
    using((reviews) =>
      Effect.gen(function* () {
        expect(yield* reviews.list('shop', 'pull/7')).toEqual([]);
        yield* reviews.set('shop', 'pull/7', [
          { path: 'a.ts', hash: 'h1', reviewed: true },
          { path: 'b.ts', hash: 'h2', reviewed: false },
        ]);
        const changed = yield* reviews.set('shop', 'pull/7', [
          { path: 'b.ts', hash: 'h3', reviewed: true },
        ]);
        expect(changed.map(({ value }) => value)).toMatchObject([
          { path: 'b.ts', hash: 'h3', reviewed: true },
        ]);
        const marks = (yield* reviews.list('shop', 'pull/7')).map(
          ({ value: { path, hash, reviewed } }) => ({ path, hash, reviewed }),
        );
        expect(marks).toEqual([
          { path: 'a.ts', hash: 'h1', reviewed: true },
          { path: 'b.ts', hash: 'h3', reviewed: true },
        ]);
        expect(yield* reviews.list('shop', 'pull/8')).toEqual([]);
        expect(yield* reviews.list('other', 'pull/7')).toEqual([]);
      }),
    ));

  it('lists every mark of a review, however many files it has', () =>
    using((reviews) =>
      Effect.gen(function* () {
        yield* reviews.set(
          'shop',
          'pull/7',
          Array.from({ length: 250 }, (_, at) => ({
            path: `src/${at}.ts`,
            hash: 'h1',
            reviewed: at === 0,
          })),
        );
        expect(yield* reviews.list('shop', 'pull/7')).toHaveLength(250);
      }),
    ));
});
