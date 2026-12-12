import { Effect, Fiber, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Query, QueryCache } from '../public.ts';
import type { AnyQuery, QueryCacheOptions } from '../types.ts';
import type { QueryResult } from '../result.ts';

export const Weather = Schema.Struct({
  city: Schema.String,
  temp: Schema.Number,
});
export type Weather = typeof Weather.Type;

export const WeatherError = Schema.TaggedStruct('WeatherError', {
  reason: Schema.String,
});
export type WeatherError = typeof WeatherError.Type;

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

export const peek = (query: AnyQuery, args: unknown) =>
  QueryCache.use((cache) => cache.result(query, args));

export const wait = (millis: number) => TestClock.adjust(`${millis} millis`);

export const answered = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const fiber = yield* Effect.forkChild(effect);
    yield* wait(100);
    const answer = yield* Fiber.join(fiber);
    yield* wait(0);
    return answer;
  });
