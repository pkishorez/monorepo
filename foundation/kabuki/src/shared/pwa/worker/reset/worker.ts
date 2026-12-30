import { Effect } from 'effect';
import { CACHE_PREFIX } from '../../build/index.ts';
import { attempt, GlobalScope, openCache } from '../precache/index.ts';
import { resetPage } from './page.ts';

const CACHE = `${CACHE_PREFIX}reset`;
const KEY = '/__kabuki/reset';

const numberOnDevice = Effect.gen(function* () {
  const cache = yield* openCache(CACHE);
  const kept = yield* attempt(() => cache.match(KEY));
  return kept === undefined ? null : Number(yield* attempt(() => kept.text()));
});

export const isBehind = (
  number: number,
): Effect.Effect<boolean, never, GlobalScope> =>
  number === 0
    ? Effect.succeed(false)
    : Effect.gen(function* () {
        const scope = yield* GlobalScope;
        const kept = yield* numberOnDevice;
        return kept === null ? scope.hasActiveWorker() : kept < number;
      }).pipe(Effect.orElseSucceed(() => false));

export const rememberReset = (
  number: number,
): Effect.Effect<void, Error, GlobalScope> =>
  number === 0
    ? Effect.void
    : Effect.flatMap(openCache(CACHE), (cache) =>
        attempt(() => cache.put(KEY, new Response(String(number)))),
      );

export const resetWhenBehind = <R>(
  number: number,
  answer: Effect.Effect<Response, Error, R>,
): Effect.Effect<Response, Error, R | GlobalScope> =>
  Effect.flatMap(isBehind(number), (behind) =>
    behind
      ? Effect.succeed(
          new Response(resetPage({ cache: CACHE, key: KEY, number }), {
            headers: { 'content-type': 'text/html; charset=utf-8' },
          }),
        )
      : answer,
  );
