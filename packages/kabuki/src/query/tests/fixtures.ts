import { Effect, Fiber, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Query, QueryCache } from '../public.ts';
import type { AnyQuery, QueryCacheOptions } from '../types.ts';
import type { QueryResult } from '../result.ts';

/*
 * A weather server in memory, slow by 100 ms, a cache in front of it, and
 * readers that keep every result they are set.
 */

export const Weather = Schema.Struct({
  city: Schema.String,
  temp: Schema.Number,
});
export type Weather = typeof Weather.Type;

export const WeatherError = Schema.TaggedStruct('WeatherError', {
  reason: Schema.String,
});
export type WeatherError = typeof WeatherError.Type;

/** A server: its temperatures by city, what it was asked, and whether it fails. */
export const server = () => {
  const temps = new Map<string, number>();
  const asked: Array<string> = [];
  let failing = false;
  return {
    asked,
    set: (city: string, temp: number) => void temps.set(city, temp),
    fail: (on: boolean) => void (failing = on),
    get: (city: string) =>
      Effect.sleep('100 millis').pipe(
        Effect.andThen(
          Effect.suspend(() => {
            asked.push(city);
            return failing
              ? Effect.fail(WeatherError.make({ reason: 'down' }))
              : Effect.succeed({ city, temp: temps.get(city) ?? 20 });
          }),
        ),
      ),
  };
};

/** A GetWeather Query over a server, fresh for a second unless said. */
export const weatherQuery = (
  api: ReturnType<typeof server>,
  options?: {
    readonly staleTime?: number;
    readonly gcTime?: number;
    readonly persist?: boolean;
  },
) =>
  Query.make('GetWeather', {
    args: Schema.Struct({ city: Schema.String }),
    success: Weather,
    error: WeatherError,
    run: ({ city }) => api.get(city),
    staleTime: options?.staleTime ?? 1000,
    ...(options?.gcTime === undefined ? {} : { gcTime: options.gcTime }),
    ...(options?.persist ? { persist: true } : {}),
    tags: ({ city }) => ['weather', `weather:${city}`],
  });

/** Runs a test with a Query cache and the TestClock. */
export const cached = <A, E>(
  effect: Effect.Effect<A, E, Scope.Scope | QueryCache>,
  options?: QueryCacheOptions,
) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(
      Effect.provide(QueryCache.layer(options)),
      Effect.provide(TestClock.layer()),
    ),
  );

/** A reader of a key: every result it is set, and how to make it leave. */
export const reader = <Args, A, E, R>(
  query: Query<Args, A, E, R>,
  args: Args,
) =>
  Effect.gen(function* () {
    const seen: Array<QueryResult<A, E>> = [];
    const fiber = yield* Effect.forkChild(
      Effect.scoped(
        QueryCache.follow(query, args, (result) =>
          Effect.sync(() => void seen.push(result)),
        ),
      ),
    );
    yield* Effect.yieldNow;
    return {
      seen,
      last: () => seen.at(-1),
      leave: Fiber.interrupt(fiber),
    };
  });

/** What a new reader would be shown now. */
export const peek = (query: AnyQuery, args: unknown) =>
  QueryCache.use((cache) => cache.result(query, args));

/** Lets time pass. */
export const wait = (millis: number) => TestClock.adjust(`${millis} millis`);

/** Runs an Effect that waits on the server, letting its 100 ms pass, and gives its answer; then lets every reader hear of it. */
export const answered = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const fiber = yield* Effect.forkChild(effect);
    yield* wait(100);
    const answer = yield* Fiber.join(fiber);
    yield* wait(0);
    return answer;
  });
