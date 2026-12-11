import { Effect, Fiber, Schema } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { Query, QueryCache, QueryStore } from '../public.ts';
import type { Weather } from './fixtures.ts';
import {
  answered,
  cached,
  peek,
  reader,
  server,
  wait,
  weatherQuery,
} from './fixtures.ts';

/* The Query cache: one entry per Query and key, shared by every reader. */

const lisbon = { city: 'Lisbon' };
const porto = { city: 'Porto' };

const success = (value: unknown, more: object = {}) => ({
  _tag: 'Success',
  value,
  fetching: false,
  placeholder: false,
  stale: false,
  ...more,
});

describe('the Query cache', () => {
  it('shares one fetch between every reader of a key', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api);
        const one = yield* reader(GetWeather, lisbon);
        const two = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        expect(api.asked).toEqual(['Lisbon']);
        const answer = success({ city: 'Lisbon', temp: 20 }, { at: 100 });
        expect(one.last()).toEqual(answer);
        expect(two.last()).toEqual(answer);
      }),
    ));

  it('shows a stale copy, fetching behind it, and turns a copy stale when its time is up', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api);
        const first = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        yield* wait(1000);
        expect(first.last()).toMatchObject({ stale: true, fetching: false });
        yield* first.leave;
        api.set('Lisbon', 25);
        const second = yield* reader(GetWeather, lisbon);
        expect(second.seen).toEqual([
          success(
            { city: 'Lisbon', temp: 20 },
            { at: 100, stale: true, fetching: true },
          ),
        ]);
        yield* wait(100);
        expect(second.last()).toEqual(
          success({ city: 'Lisbon', temp: 25 }, { at: 1200 }),
        );
        expect(api.asked).toEqual(['Lisbon', 'Lisbon']);
      }),
    ));

  it('a fresh copy is shown and not fetched', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api);
        yield* answered(GetWeather.prefetchEffect(lisbon));
        yield* wait(500);
        const late = yield* reader(GetWeather, lisbon);
        expect(late.seen).toEqual([
          success({ city: 'Lisbon', temp: 20 }, { at: 100 }),
        ]);
        expect(api.asked).toEqual(['Lisbon']);
      }),
    ));

  it('shows the placeholder, fetching, until the answer', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = Query.make('GetWeather', {
          args: Schema.Struct({ city: Schema.String }),
          success: Schema.Struct({
            city: Schema.String,
            temp: Schema.NullOr(Schema.Number),
          }),
          run: ({ city }) => api.get(city).pipe(Effect.orDie),
          placeholder: ({ city }) => ({ city, temp: null }),
        });
        expect(GetWeather.result.initial).toEqual({ _tag: 'Pending' });
        const one = yield* reader(GetWeather, lisbon);
        expect(one.seen).toEqual([
          success(
            { city: 'Lisbon', temp: null },
            { placeholder: true, fetching: true, stale: true, at: 0 },
          ),
        ]);
        yield* wait(100);
        expect(one.last()).toMatchObject({
          placeholder: false,
          value: { temp: 20 },
        });
      }),
    ));

  it("a placeholder that needs no args is the entry's initial", () => {
    const GetNews = Query.make('GetNews', {
      args: Schema.Struct({}),
      success: Schema.Array(Schema.String),
      run: () => Effect.succeed(['news']),
      placeholder: () => [],
    });
    expect(GetNews.result.initial).toEqual(
      success([], { placeholder: true, fetching: true, stale: true, at: 0 }),
    );
  });

  it('never sets Pending for a new key with nothing kept: it sets nothing until the answer', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server());
        expect(GetWeather.result.initial).toEqual({ _tag: 'Pending' });
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(50);
        expect(one.seen).toEqual([]);
        yield* wait(50);
        expect(one.seen.map((each) => each._tag)).toEqual(['Success']);
      }),
    ));

  it('sets Pending after a clear, so what was cleared is never shown again', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server());
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        yield* QueryCache.clearEffect;
        yield* wait(0);
        expect(one.last()).toEqual({ _tag: 'Pending' });
        yield* wait(100);
        expect(one.seen.map((each) => each._tag)).toEqual([
          'Success',
          'Pending',
          'Success',
        ]);
      }),
    ));

  it('forget drops every answer too, but readers keep what they show until the new one', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server());
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        yield* QueryCache.use((cache) => cache.forget);
        expect(yield* peek(GetWeather, lisbon)).toEqual({ _tag: 'Pending' });
        yield* wait(100);
        expect(one.seen.map((each) => each._tag)).toEqual([
          'Success',
          'Success',
        ]);
      }),
    ));

  it('a failure keeps the last answer and counts the failures in a row', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api);
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        api.fail(true);
        yield* answered(GetWeather.reloadEffect(lisbon));
        expect(one.last()).toEqual({
          _tag: 'Failure',
          error: { _tag: 'WeatherError', reason: 'down' },
          value: { city: 'Lisbon', temp: 20 },
          fetching: false,
          failures: 1,
        });
        yield* Effect.forkChild(GetWeather.reloadEffect(lisbon));
        yield* wait(0);
        expect(one.last()).toMatchObject({
          _tag: 'Failure',
          fetching: true,
          failures: 1,
        });
        yield* wait(100);
        expect(one.last()).toMatchObject({
          _tag: 'Failure',
          fetching: false,
          failures: 2,
        });
        api.fail(false);
        yield* answered(GetWeather.reloadEffect(lisbon));
        expect(one.last()).toMatchObject({ _tag: 'Success' });
      }),
    ));

  it('a defect in run is reported and is a Failure, a QueryDefect, keeping the last answer', () =>
    cached(
      Effect.gen(function* () {
        const failed = vi.spyOn(console, 'error').mockImplementation(() => {});
        let broken = false;
        const GetNews = Query.make('GetNews', {
          args: Schema.Struct({}),
          success: Schema.String,
          run: () => (broken ? Effect.die('boom') : Effect.succeed('news')),
        });
        const one = yield* reader(GetNews, {});
        yield* wait(0);
        broken = true;
        yield* GetNews.reloadEffect({});
        yield* wait(0);
        const result = {
          _tag: 'Failure',
          error: { _tag: 'QueryDefect', message: 'boom' },
          value: 'news',
          fetching: false,
          failures: 1,
        };
        expect(one.last()).toEqual(result);
        // Its Schema keeps it, so a Snapshot does.
        const schema = GetNews.result.schema;
        expect(
          Schema.decodeUnknownSync(schema)(
            Schema.encodeSync(schema)(result as never),
          ),
        ).toEqual(result);
        expect(failed.mock.calls.join(' ')).toMatch(/Query GetNews failed/);
        failed.mockRestore();
      }),
    ));

  it('a first answer that dies, thrown or rejected, is a Failure, never Pending', () =>
    cached(
      Effect.gen(function* () {
        const failed = vi.spyOn(console, 'error').mockImplementation(() => {});
        const Thrown = Query.make('Thrown', {
          args: Schema.Struct({}),
          success: Schema.String,
          run: () =>
            Effect.sync((): string => {
              throw new Error('thrown');
            }),
        });
        const Rejected = Query.make('Rejected', {
          args: Schema.Struct({}),
          success: Schema.String,
          run: () =>
            Effect.promise(() => Promise.reject(new Error('rejected'))),
        });
        const thrown = yield* reader(Thrown, {});
        const rejected = yield* reader(Rejected, {});
        yield* wait(0);
        expect(thrown.last()).toEqual({
          _tag: 'Failure',
          error: { _tag: 'QueryDefect', message: 'thrown' },
          value: null,
          fetching: false,
          failures: 1,
        });
        expect(rejected.last()).toMatchObject({
          _tag: 'Failure',
          error: { _tag: 'QueryDefect', message: 'rejected' },
        });
        failed.mockRestore();
      }),
    ));

  it('drops a key gcTime after its last reader goes, unless one comes back', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api, {
          gcTime: 1000,
          staleTime: Infinity,
        });
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        yield* one.leave;
        yield* wait(500);
        const two = yield* reader(GetWeather, lisbon);
        yield* two.leave;
        yield* wait(999);
        expect(yield* peek(GetWeather, lisbon)).toMatchObject({
          _tag: 'Success',
        });
        yield* wait(1);
        expect(yield* peek(GetWeather, lisbon)).toEqual({ _tag: 'Pending' });
        expect(api.asked).toEqual(['Lisbon']);
      }),
    ));

  it('drops the least recently used past maxEntries, never one being read', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server(), { staleTime: Infinity });
        const read = yield* reader(GetWeather, { city: 'A' });
        yield* wait(100);
        for (const city of ['B', 'C', 'D']) {
          const one = yield* reader(GetWeather, { city });
          yield* wait(100);
          yield* one.leave;
        }
        const kept = [];
        for (const city of ['A', 'B', 'C', 'D'])
          kept.push((yield* peek(GetWeather, { city }))._tag);
        expect(kept).toEqual(['Success', 'Pending', 'Success', 'Success']);
        yield* read.leave;
      }),
      { maxEntries: 3 },
    ));

  it('never drops one being fetched, seeded, or prefetched and not read yet', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server(), { staleTime: Infinity });
        // A parent and a child page prefetched together, as a move does.
        const both = yield* Effect.forkChild(
          Effect.all(
            [
              GetWeather.prefetchEffect({ city: 'A' }),
              GetWeather.prefetchEffect({ city: 'B' }),
            ],
            { concurrency: 'unbounded' },
          ),
        );
        yield* wait(100);
        yield* Fiber.join(both);
        yield* QueryCache.use((cache) =>
          cache.seed(
            GetWeather,
            { city: 'C' },
            {
              _tag: 'Success',
              value: { city: 'C', temp: 1 },
              at: 0,
            },
          ),
        );
        const kept = [];
        for (const city of ['A', 'B', 'C'])
          kept.push((yield* peek(GetWeather, { city }))._tag);
        expect(kept).toEqual(['Success', 'Success', 'Success']);
      }),
      { maxEntries: 1 },
    ));

  it('with maxEntries 0, keeps nothing no one reads: a key goes as its last reader leaves', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api, { staleTime: Infinity });
        // A prefetch waits for its reader.
        yield* answered(GetWeather.prefetchEffect(lisbon));
        const one = yield* reader(GetWeather, lisbon);
        const two = yield* reader(GetWeather, lisbon);
        expect(api.asked).toEqual(['Lisbon']);
        yield* one.leave;
        expect(yield* peek(GetWeather, lisbon)).toMatchObject({
          _tag: 'Success',
        });
        yield* two.leave;
        expect(yield* peek(GetWeather, lisbon)).toEqual({ _tag: 'Pending' });
      }),
      { maxEntries: 0 },
    ));

  it('a seeded key turning old tells its readers it is stale', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server(), { staleTime: 1000 });
        yield* QueryCache.use((cache) =>
          cache.seed(GetWeather, lisbon, {
            _tag: 'Success',
            value: { city: 'Lisbon', temp: 1 },
            at: 0,
          }),
        );
        yield* wait(5000);
        const first = yield* reader(GetWeather, lisbon);
        expect(first.last()).toMatchObject({ stale: false, fetching: false });
        // A later read ends the seed: the first reader hears it is stale.
        const second = yield* reader(GetWeather, lisbon);
        yield* wait(0);
        expect(first.seen).toContainEqual(
          expect.objectContaining({ stale: true }),
        );
        yield* second.leave;
      }),
    ));

  it('reloads the keys its tags name that are read, and marks the rest stale', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api, { staleTime: Infinity });
        const one = yield* reader(GetWeather, lisbon);
        yield* answered(GetWeather.prefetchEffect(porto));
        api.set('Lisbon', 30);
        yield* answered(QueryCache.reloadEffect({ tags: ['weather'] }));
        expect(api.asked).toEqual(['Lisbon', 'Porto', 'Lisbon']);
        expect(one.last()).toMatchObject({ value: { temp: 30 }, stale: false });
        expect(yield* peek(GetWeather, porto)).toMatchObject({ stale: true });
        yield* answered(QueryCache.reloadEffect({ tags: ['weather:Lisbon'] }));
        expect(api.asked).toEqual(['Lisbon', 'Porto', 'Lisbon', 'Lisbon']);
      }),
    ));

  it('clear drops every answer, and fetches again the keys being read', () =>
    cached(
      Effect.gen(function* () {
        const api = server();
        const GetWeather = weatherQuery(api, { staleTime: Infinity });
        const one = yield* reader(GetWeather, lisbon);
        yield* answered(GetWeather.prefetchEffect(porto));
        api.set('Lisbon', 5);
        yield* QueryCache.clearEffect;
        expect(yield* peek(GetWeather, porto)).toEqual({ _tag: 'Pending' });
        expect(yield* peek(GetWeather, lisbon)).toEqual({ _tag: 'Pending' });
        yield* wait(100);
        expect(one.last()).toMatchObject({ value: { temp: 5 } });
      }),
    ));

  it('set and patch change the answer every reader shows', () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server());
        const one = yield* reader(GetWeather, lisbon);
        yield* wait(100);
        yield* GetWeather.setEffect(lisbon, { city: 'Lisbon', temp: 1 });
        yield* wait(0);
        expect(one.last()).toEqual(
          success({ city: 'Lisbon', temp: 1 }, { at: 100 }),
        );
        yield* GetWeather.patchEffect(lisbon, (w) => ({
          ...w,
          temp: w.temp + 1,
        }));
        yield* wait(0);
        expect(one.last()).toMatchObject({ value: { temp: 2 } });
      }),
    ));

  it('keeps the answers of a Query with persist, and a new cache reads them back', async () => {
    const store = QueryStore.memory();
    const api = server();
    const GetWeather = weatherQuery(api, { persist: true, staleTime: 10_000 });
    await cached(
      Effect.gen(function* () {
        yield* answered(GetWeather.prefetchEffect(lisbon));
      }),
      { store },
    );
    await expect(keptIn(store)).resolves.toEqual([
      {
        key: 'GetWeather:{"city":"Lisbon"}',
        value: { city: 'Lisbon', temp: 20 },
        at: 100,
      },
    ]);
    await cached(
      Effect.gen(function* () {
        const one = yield* reader(GetWeather, lisbon);
        expect(one.seen).toEqual([
          success({ city: 'Lisbon', temp: 20 }, { at: 100 }),
        ]);
        yield* QueryCache.clearEffect;
      }),
      { store },
    );
    expect(api.asked).toEqual(['Lisbon']);
    await expect(keptIn(store)).resolves.toEqual([]);
  });

  it("gives an Actor's data entry: its Shape's Schema and initial, and its Build's args and read", () =>
    cached(
      Effect.gen(function* () {
        const GetWeather = weatherQuery(server());
        const { schema, initial } = GetWeather.result;
        expect(Schema.encodeSync(schema)(initial)).toEqual({ _tag: 'Pending' });
        const entry = GetWeather.follow(
          ({ props }: { props: { city: string } }) => ({ city: props.city }),
        );
        const args = entry.args({ props: { city: 'Lisbon' } });
        const set: Array<unknown> = [];
        yield* Effect.forkChild(
          Effect.scoped(
            entry.read({
              args,
              set: (value) => Effect.sync(() => void set.push(value)),
            }),
          ),
        );
        yield* wait(100);
        expect(set).toEqual([
          success({ city: 'Lisbon', temp: 20 }, { at: 100 }),
        ]);
        expect(Schema.encodeSync(schema)(set[0] as never)).toEqual(set[0]);
      }),
    ));

  it('the Commands are data an Update gives', () => {
    const GetWeather = weatherQuery(server());
    expect(GetWeather.reload(lisbon)).toEqual({
      name: 'reload GetWeather',
      args: lisbon,
    });
    expect(GetWeather.prefetch(lisbon)).toEqual({
      name: 'prefetch GetWeather',
      args: lisbon,
    });
    const value: Weather = { city: 'Lisbon', temp: 1 };
    expect(GetWeather.set(lisbon, value)).toEqual({
      name: 'set GetWeather',
      args: { args: lisbon, value },
    });
    expect(QueryCache.reload({ tags: ['weather'] })).toEqual({
      name: 'reload the Query cache',
      args: { tags: ['weather'] },
    });
    expect(QueryCache.clear()).toEqual({
      name: 'clear the Query cache',
      args: undefined,
    });
  });
});

/** Everything a store keeps. */
const keptIn = (store: QueryStore) => Effect.runPromise(store.load);
