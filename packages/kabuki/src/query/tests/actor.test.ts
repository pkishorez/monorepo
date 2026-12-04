import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Command, History, Runtime } from '../../core/index.ts';
import type { Entry } from '../../core/snapshot/index.ts';
import { Mutation, QueryCache } from '../index.ts';
import { cached, server, wait, weatherQuery } from './fixtures.ts';

/*
 * A Query read by a real Runtime: an Actor follows the weather of the city
 * in its Model, and steers the Query cache with Commands from its Updates.
 */

/** The forecast app over a server: its Actor, the server, and a Mutation that saves a temperature. */
const forecast = () => {
  const api = server();
  let refusing = false;
  const GetWeather = weatherQuery(api);
  const SaveTemp = Mutation.make('SaveTemp', {
    run: ({ city, temp }: { city: string; temp: number }) =>
      Effect.sleep('50 millis').pipe(
        Effect.andThen(
          Effect.suspend(() =>
            refusing
              ? Effect.fail('refused' as const)
              : Effect.sync(() => api.set(city, temp)),
          ),
        ),
      ),
    optimistic: ({ city, temp }) => [
      GetWeather.patch({ city }, (weather) => ({ ...weather, temp })),
    ],
    invalidates: ({ city }) => [`weather:${city}`],
  });
  const save = Command.make('save', {
    args: Schema.Struct({ city: Schema.String, temp: Schema.Number }),
    run: (args) =>
      SaveTemp(args).pipe(
        Effect.as({ _tag: 'Saved' as const }),
        Effect.catch(() => Effect.succeed({ _tag: 'Refused' as const })),
      ),
  });
  const Forecast = Actor.define('Forecast', {
    requires: [QueryCache],
    model: { city: Schema.String },
    message: {
      Picked: { city: Schema.String },
      Reload: {},
      Fix: { temp: Schema.Number },
      ReloadAll: {},
      SignOut: {},
      Save: { temp: Schema.Number },
      Saved: {},
      Refused: {},
    },
    data: { weather: GetWeather.result },
  });
  const ForecastLive = Forecast.build({
    init: () => ({ model: { city: 'Lisbon' } }),
    data: {
      weather: GetWeather.follow(({ model }) => ({ city: model.city })),
    },
    on: {
      Picked: ({ city }) => ({ model: { city } }),
      Reload: (_, { model }) => ({
        command: GetWeather.reload({ city: model.city }),
      }),
      Fix: ({ temp }, { model }) => ({
        command: GetWeather.set(
          { city: model.city },
          { city: model.city, temp },
        ),
      }),
      ReloadAll: () => ({ command: QueryCache.reload({ tags: ['weather'] }) }),
      SignOut: () => ({ command: QueryCache.clear() }),
      Save: ({ temp }, { model }) => ({
        command: save({ city: model.city, temp }),
      }),
      Saved: () => ({}),
      Refused: () => ({}),
    },
  });
  return { api, ForecastLive, refuse: () => void (refusing = true) };
};

/**
 * A running Forecast over the test's Query cache, with its History kept, and
 * each batch of entries the Runtime played, as a View is told of them.
 */
const running = (app: ReturnType<typeof forecast>) =>
  Effect.gen(function* () {
    const cache = yield* QueryCache;
    const runtime = yield* Runtime.scoped(app.ForecastLive, {
      layer: Layer.succeed(QueryCache, cache),
      running: false,
    });
    let history = History.init(runtime.snapshot);
    const drains: Array<ReadonlyArray<string>> = [];
    runtime.subscribe((entries) => {
      history = History.add(history, entries);
      if (entries.length > 0) drains.push(entries.map(tagOf));
    });
    yield* Effect.promise(() => runtime.start());
    return {
      runtime,
      drains,
      history: () => history,
      weather: () => runtime.root.data.weather,
      send: (message: Parameters<typeof runtime.root.send>[0]) =>
        runtime.root.send(message),
    };
  });

const tagOf = (entry: Entry) =>
  'message' in entry ? entry.message._tag : `data ${entry.data.name}`;

const lisbon = (temp: number, more: object = {}) => ({
  _tag: 'Success',
  value: { city: 'Lisbon', temp },
  fetching: false,
  placeholder: false,
  stale: false,
  ...more,
});

describe('an Actor reading a Query', () => {
  it('is Pending, then ready with the first answer', () =>
    cached(
      Effect.gen(function* () {
        const app = yield* running(forecast());
        expect(app.weather()).toEqual({
          status: 'initial',
          value: { _tag: 'Pending' },
        });
        yield* wait(100);
        expect(app.weather()).toEqual({
          status: 'ready',
          value: lisbon(20, { at: 100 }),
        });
      }),
    ));

  it('keeps the previous Success, changing, when its args change, and a cached copy lands in the same drain', () =>
    cached(
      Effect.gen(function* () {
        const app = yield* running(forecast());
        yield* wait(100);
        app.send({ _tag: 'Picked', city: 'Porto' });
        yield* wait(0);
        expect(app.weather()).toEqual({
          status: 'changing',
          value: lisbon(20, { at: 100 }),
        });
        yield* wait(100);
        expect(app.weather()).toMatchObject({
          status: 'ready',
          value: { value: { city: 'Porto' } },
        });
        app.drains.length = 0;
        app.send({ _tag: 'Picked', city: 'Lisbon' });
        yield* wait(0);
        expect(app.weather()).toEqual({
          status: 'ready',
          value: lisbon(20, { at: 100 }),
        });
        expect(app.drains).toEqual([['Picked', 'data weather']]);
      }),
    ));

  it('reloads, sets, reloads by tag and clears with Commands from its Updates', () =>
    cached(
      Effect.gen(function* () {
        const { api, ForecastLive } = forecast();
        const app = yield* running({ api, ForecastLive, refuse: () => {} });
        yield* wait(100);
        api.set('Lisbon', 21);
        app.send({ _tag: 'Reload' });
        yield* wait(0);
        expect(app.weather().value).toMatchObject({ fetching: true });
        yield* wait(100);
        expect(app.weather().value).toEqual(lisbon(21, { at: 200 }));

        app.send({ _tag: 'Fix', temp: 5 });
        yield* wait(0);
        expect(app.weather().value).toEqual(lisbon(5, { at: 200 }));

        api.set('Lisbon', 22);
        app.send({ _tag: 'ReloadAll' });
        yield* wait(100);
        expect(app.weather().value).toEqual(lisbon(22, { at: 300 }));

        api.set('Lisbon', 23);
        app.send({ _tag: 'SignOut' });
        yield* wait(0);
        // Pending, as a sign-out wants: the last person's value is gone.
        expect(app.weather()).toEqual({
          status: 'ready',
          value: { _tag: 'Pending' },
        });
        yield* wait(100);
        expect(app.weather().value).toEqual(lisbon(23, { at: 400 }));
        expect(api.asked).toHaveLength(4);
      }),
    ));

  it('shows a Mutation’s patch at once, then the server’s answer', () =>
    cached(
      Effect.gen(function* () {
        const app = yield* running(forecast());
        yield* wait(100);
        app.send({ _tag: 'Save', temp: 30 });
        yield* wait(0);
        expect(app.weather().value).toEqual(lisbon(30, { at: 100 }));
        yield* wait(50);
        expect(app.weather().value).toEqual(
          lisbon(30, { at: 100, fetching: true }),
        );
        yield* wait(100);
        expect(app.weather().value).toEqual(lisbon(30, { at: 250 }));
        expect(app.drains.flat()).toContain('Saved');
        // Never back to the old value in between.
        const temps = History.entries(app.history()).flatMap((entry) =>
          'data' in entry
            ? [(entry.data.value as { value: { temp: number } }).value.temp]
            : [],
        );
        expect(temps).toEqual([20, 30, 30, 30]);
      }),
    ));

  it('takes a refused Mutation’s patch off at once', () =>
    cached(
      Effect.gen(function* () {
        const app = forecast();
        app.refuse();
        const live = yield* running(app);
        yield* wait(100);
        live.send({ _tag: 'Save', temp: 30 });
        yield* wait(0);
        expect(live.weather().value).toMatchObject({ value: { temp: 30 } });
        yield* wait(50);
        expect(live.weather().value).toEqual(lisbon(20, { at: 100 }));
        expect(live.drains.flat()).toContain('Refused');
      }),
    ));

  it('replays its History to the same values, without running the Query', () =>
    cached(
      Effect.gen(function* () {
        const { api, ForecastLive } = forecast();
        const app = yield* running({ api, ForecastLive, refuse: () => {} });
        yield* wait(100);
        app.send({ _tag: 'Picked', city: 'Porto' });
        yield* wait(100);
        app.send({ _tag: 'Fix', temp: 1 });
        yield* wait(0);
        const asked = api.asked.length;
        const history = app.history();
        expect(History.entries(history).map(tagOf)).toEqual([
          'data weather',
          'Picked',
          // A new key with nothing kept sets nothing until its answer.
          'data weather',
          'Fix',
          'data weather',
        ]);
        expect(History.snapshot(ForecastLive, history)).toEqual(
          app.runtime.snapshot,
        );
        const [, picked] = History.entries(history);
        const before = Runtime.make(ForecastLive, {
          snapshot: History.snapshot(ForecastLive, history, picked!.id),
          running: false,
          layer: Layer.succeed(QueryCache, yield* QueryCache),
        });
        expect(before.root.data.weather).toEqual({
          status: 'changing',
          value: lisbon(20, { at: 100 }),
        });
        expect(api.asked).toHaveLength(asked);
      }),
    ));
});
