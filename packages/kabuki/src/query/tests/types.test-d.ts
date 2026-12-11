import { Context, Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { expectTypeOf } from 'vitest';
import type { QueryDefect } from '../index.ts';
import { Mutation, Query, QueryCache, QueryResult } from '../index.ts';
import { Actor } from '../../core/index.ts';
import type { Command, DataEntry } from '../../core/actor/index.ts';
import type { QueryData, QueryRead } from '../types.ts';

/*
 * A Query's types follow from its Schemas and its run: no error Schema, no
 * error; the Capabilities its run uses are what its reads and Commands
 * need, beside the Query cache.
 */

class WeatherApi extends Context.Service<
  WeatherApi,
  { readonly get: (city: string) => Effect.Effect<Weather, WeatherError> }
>()('WeatherApi') {}

const Weather = Schema.Struct({ city: Schema.String, temp: Schema.Number });
type Weather = typeof Weather.Type;
const WeatherError = Schema.TaggedStruct('WeatherError', {
  reason: Schema.String,
});
type WeatherError = typeof WeatherError.Type;

const GetWeather = Query.make('GetWeather', {
  args: Schema.Struct({ city: Schema.String }),
  success: Weather,
  error: WeatherError,
  run: ({ city }) => WeatherApi.use((api) => api.get(city)),
});

const GetNews = Query.make('GetNews', {
  args: Schema.Struct({}),
  success: Schema.String,
  run: () => Effect.succeed('news'),
});

// QueryResult
expectTypeOf<QueryResult<Weather, WeatherError>>().toEqualTypeOf<
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: Weather;
      readonly fetching: boolean;
      readonly placeholder: boolean;
      readonly stale: boolean;
      readonly at: number;
    }
  | {
      readonly _tag: 'Failure';
      readonly error: WeatherError | QueryDefect;
      readonly value: Weather | null;
      readonly fetching: boolean;
      readonly failures: number;
    }
>();
expectTypeOf<
  Extract<QueryResult<Weather, never>, { _tag: 'Failure' }>['error']
>().toEqualTypeOf<QueryDefect>();
expectTypeOf<
  Extract<
    QueryResult<Weather, WeatherError, never>,
    { _tag: 'Failure' }
  >['error']
>().toEqualTypeOf<WeatherError>();
expectTypeOf(QueryResult.schema(Weather).Type).toEqualTypeOf<
  QueryResult<Weather, never>
>();
expectTypeOf(
  QueryResult.schema(Weather, WeatherError, { defects: false }).Type,
).toEqualTypeOf<QueryResult<Weather, WeatherError, never>>();

// Query
expectTypeOf(GetWeather).toEqualTypeOf<
  Query<{ readonly city: string }, Weather, WeatherError, WeatherApi>
>();
expectTypeOf(GetNews).toEqualTypeOf<Query<{}, string, never, never>>();
expectTypeOf(GetWeather.result).toEqualTypeOf<
  QueryData<Weather, WeatherError>
>();
expectTypeOf(
  GetWeather.follow(({ props }: { props: { city: string } }) => ({
    city: props.city,
  })),
).toEqualTypeOf<
  QueryRead<
    { props: { city: string } },
    { readonly city: string },
    Weather,
    WeatherError,
    WeatherApi
  >
>();
expectTypeOf(GetWeather.reload({ city: 'Lisbon' })).toEqualTypeOf<
  Command<void, QueryCache | WeatherApi>
>();
expectTypeOf(GetWeather.set).parameter(1).toEqualTypeOf<Weather>();
expectTypeOf(GetWeather.reloadEffect({ city: 'Lisbon' })).toEqualTypeOf<
  Effect.Effect<void, never, QueryCache | WeatherApi>
>();
expectTypeOf(
  QueryCache.follow(GetWeather, { city: 'Lisbon' }, () => Effect.void),
).toEqualTypeOf<
  Effect.Effect<never, never, Scope.Scope | QueryCache | WeatherApi>
>();
expectTypeOf(QueryCache.reload({ tags: ['weather'] })).toEqualTypeOf<
  Command<void, QueryCache>
>();

// A run that fails needs an error Schema.
Query.make('Unsaid', {
  args: Schema.Struct({}),
  success: Schema.String,
  // @ts-expect-error: without `error`, a run never fails
  run: () => Effect.fail('nope' as const),
});

// Mutation
class TasksApi extends Context.Service<
  TasksApi,
  {
    readonly save: (
      id: string,
      notes: string,
    ) => Effect.Effect<void, 'SaveError'>;
  }
>()('TasksApi') {}

const GetTask = Query.make('GetTask', {
  args: Schema.Struct({ id: Schema.String }),
  success: Schema.Struct({ id: Schema.String, notes: Schema.String }),
  run: ({ id }) => Effect.succeed({ id, notes: '' }),
});

const SaveNotes = Mutation.make('SaveNotes', {
  run: ({ id, notes }: { id: string; notes: string }) =>
    TasksApi.use((api) => api.save(id, notes)),
  optimistic: ({ id, notes }) => [
    GetTask.patch({ id }, (task) => ({ ...task, notes })),
  ],
  invalidates: ({ id }) => [`task:${id}`],
});

expectTypeOf(SaveNotes({ id: '1', notes: 'x' })).toEqualTypeOf<
  Effect.Effect<void, 'SaveError', TasksApi | QueryCache>
>();
expectTypeOf(SaveNotes).toEqualTypeOf<
  Mutation<{ id: string; notes: string }, void, 'SaveError', TasksApi>
>();

// In an Actor: the Shape names the entry, the Build follows it, typed from the Shape.
const Forecast = Actor.define('Forecast', {
  requires: [QueryCache, WeatherApi],
  props: { city: Schema.String },
  message: { Looked: {} },
  data: { weather: GetWeather.result },
});

const ForecastLive = Forecast.build({
  data: {
    weather: GetWeather.follow(({ props }) => {
      expectTypeOf(props).toEqualTypeOf<{ readonly city: string }>();
      return { city: props.city };
    }),
  },
  on: {
    Looked: (_, { data }) => {
      expectTypeOf(data.weather).toEqualTypeOf<
        DataEntry<
          QueryResult<Weather, WeatherError>,
          QueryResult<Weather, WeatherError>
        >
      >();
      return {};
    },
  },
});
void ForecastLive;

// Its args must be the Query's.
Forecast.build({
  data: {
    // @ts-expect-error: a Query's args, not the Instance's
    weather: GetWeather.follow(({ props }) => ({ town: props.city })),
  },
  on: { Looked: () => ({}) },
});

// Its Capabilities must be in the Actor's Requires.
Actor.define('Unready', {
  requires: [QueryCache],
  data: { weather: GetWeather.result },
}).build({
  // @ts-expect-error: WeatherApi is not required
  data: { weather: GetWeather.follow(() => ({ city: 'Lisbon' })) },
});
