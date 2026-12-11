import { Context, Effect, Layer, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Mutation, Query, QueryCache } from '@kestack/kabuki/query';
import { Page } from '@kestack/kabuki/routing';
import { about } from './shared/metadata/index.ts';

export const CITIES = ['Lisbon', 'Oslo', 'Tokyo', 'Atlantis'] as const;

const City = Schema.Literals(CITIES);

const Weather = Schema.Struct({
  city: City,
  temp: Schema.Number,
  sky: Schema.String,
});

type City = typeof City.Type;
type Weather = typeof Weather.Type;

const WeatherUnavailable = Schema.TaggedStruct('WeatherUnavailable', {
  reason: Schema.String,
});

const ReportRefused = Schema.TaggedStruct('ReportRefused', {
  reason: Schema.String,
});

const SKIES: Record<City, string> = {
  Lisbon: 'Sunny',
  Oslo: 'Snow',
  Tokyo: 'Light rain',
  Atlantis: 'Under water',
};

const make = (delay: number) => {
  const temps = new Map<City, number>([
    ['Lisbon', 21],
    ['Oslo', -3],
    ['Tokyo', 14],
  ]);
  return {
    get: (city: City) =>
      Effect.sleep(delay).pipe(
        Effect.andThen(
          Effect.suspend(() => {
            const temp = temps.get(city);
            return temp === undefined
              ? Effect.fail(
                  WeatherUnavailable.make({
                    reason: `No station reports from ${city}`,
                  }),
                )
              : Effect.succeed<Weather>({ city, temp, sky: SKIES[city] });
          }),
        ),
      ),
    report: ({ city, temp, refuse }: Report) =>
      Effect.sleep(delay).pipe(
        Effect.andThen(
          Effect.suspend(() =>
            refuse
              ? Effect.fail(
                  ReportRefused.make({
                    reason: `The station in ${city} disagrees`,
                  }),
                )
              : Effect.sync(() => void temps.set(city, temp)),
          ),
        ),
      ),
  };
};

export class Forecasts extends Context.Service<
  Forecasts,
  ReturnType<typeof make>
>()('kabuki-start/Forecasts') {
  static readonly answeringIn = (delay: number) =>
    Layer.sync(Forecasts, () => make(delay));
  static readonly layer = Forecasts.answeringIn(1000);
}

const Report = Schema.Struct({
  city: City,
  temp: Schema.Number,
  refuse: Schema.Boolean,
});

type Report = typeof Report.Type;

export const GetWeather = Query.make('GetWeather', {
  args: Schema.Struct({ city: City }),
  success: Weather,
  error: WeatherUnavailable,
  run: ({ city }) => Forecasts.use((forecasts) => forecasts.get(city)),
  staleTime: 10_000,
  tags: ({ city }) => ['weather', `weather:${city}`],
});

const ReportTemp = Mutation.make('ReportTemp', {
  run: (report: Report) =>
    Forecasts.use((forecasts) => forecasts.report(report)),
  optimistic: ({ city, temp }) => [
    GetWeather.patch({ city }, (weather) => ({ ...weather, temp })),
  ],
  invalidates: ({ city }) => [`weather:${city}`],
});

const report = Command.make('report', {
  args: Report,
  run: (args) =>
    ReportTemp(args).pipe(
      Effect.as({ _tag: 'Accepted' as const }),
      Effect.catch(({ reason }) =>
        Effect.succeed({ _tag: 'Refused' as const, reason }),
      ),
    ),
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const Queries = Page.define({
  path: '/queries',
  requires: [QueryCache, Forecasts],
  metadata: about(
    '/queries',
    'Queries',
    'The weather of a city, read through the Query cache, and a temperature reported with a Mutation that shows at once.',
  ),
  data: { weather: GetWeather.result },
  model: Schema.Struct({
    city: City,
    draft: Schema.NullOr(Schema.Number),
    refuseNext: Schema.Boolean,
    refused: Schema.NullOr(Schema.String),
  }),
  state: Schema.TaggedUnion({ Idle: {}, Saving: {} }),
  message: {
    Picked: asked(
      { city: City },
      'Show the weather of another city; the one shown stays, dimmed, until its answer arrives',
    ),
    Reloaded: asked(
      {},
      'Ask the Forecasts service for the shown city again, fresh or not',
    ),
    ReloadedAll: asked(
      {},
      'Ask again for every city the Query cache holds, by their weather tag',
    ),
    Adjusted: asked(
      { by: Schema.Number },
      'Change the temperature to report by this many degrees, from the one shown',
    ),
    Reported: asked(
      {},
      'Report the temperature for the shown city: shown at once, taken back if the service refuses',
    ),
    RefusalToggled: asked(
      { refuse: Schema.Boolean },
      'Make the Forecasts service refuse the next report, or not',
    ),
    Accepted: {},
    Refused: { reason: Schema.String },
  },
});

export const QueriesLive = Queries.build({
  init: () => ({
    model: { city: 'Lisbon', draft: null, refuseNext: false, refused: null },
    state: { _tag: 'Idle' },
  }),
  data: {
    weather: GetWeather.follow(({ model }) => ({ city: model.city })),
  },
  on: {
    Picked: ({ city }) => ({ model: { city, draft: null, refused: null } }),
    Reloaded: (_, { model }) => ({
      command: GetWeather.reload({ city: model.city }),
    }),
    ReloadedAll: () => ({ command: QueryCache.reload({ tags: ['weather'] }) }),
    Adjusted: ({ by }, { model, data }) => {
      const shown = data.weather.value;
      const from =
        model.draft ?? (shown._tag === 'Success' ? shown.value.temp : null);
      return from === null ? {} : { model: { draft: from + by } };
    },
    RefusalToggled: ({ refuse }) => ({ model: { refuseNext: refuse } }),
  },
  states: {
    Idle: {
      on: {
        Reported: (_, { model }) =>
          model.draft === null
            ? {}
            : {
                state: { _tag: 'Saving' },
                model: { refused: null },
                command: report({
                  city: model.city,
                  temp: model.draft,
                  refuse: model.refuseNext,
                }),
              },
      },
    },
    Saving: {
      on: {
        Accepted: () => ({ state: { _tag: 'Idle' }, model: { draft: null } }),
        Refused: ({ reason }) => ({
          state: { _tag: 'Idle' },
          model: { draft: null, refuseNext: false, refused: reason },
        }),
      },
    },
  },
});
