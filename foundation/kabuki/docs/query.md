# Queries

`@kestack/kabuki/query` is TanStack Query for Kabuki: one named, cached read
from outside is a **Query**, its answers are kept in the **Query cache**, and
one write is a **Mutation**. It is built on an Actor's [`data`](data.md) and
uses core alone; routing uses it for every page's Loader. Why is
[ADR 0054](adr/0054-the-query-cache-queries-and-mutations.md), and
[ADR 0055](adr/0055-a-page-loader-is-a-query.md) for pages.

## A Query

```ts
export const GetWeather = Query.make('GetWeather', {
  args: Schema.Struct({ city: Schema.String }),
  success: Weather,
  error: WeatherError, // optional: without it, it never fails
  run: ({ city }) => WeatherApi.get(city),
  placeholder: ({ city }) => ({ city, temp: null }), // optional
  staleTime: 60_000, // the cache's unless said: 0
  gcTime: 5 * 60_000, // the cache's unless said: 5 minutes
  tags: ({ city }) => ['weather', `weather:${city}`], // optional
  persist: true, // optional: kept in the cache's store
});
```

A Query is a description: it runs nothing until something reads it. Its key
in the cache is its name and the canonical JSON of its encoded args, so two
equal args are one key whatever order their fields are in.

## Read from an Actor

```ts
// Shape
const Forecast = Actor.define('Forecast', {
  requires: [QueryCache],
  model: { city: Schema.String },
  message: { Picked: { city: Schema.String } },
  data: { weather: GetWeather.result },
});

// Build
const ForecastLive = Forecast.build({
  init: () => ({ model: { city: 'Lisbon' } }),
  on: { Picked: ({ city }) => ({ model: { city } }) },
  data: {
    weather: GetWeather.follow(({ model }) => ({ city: model.city })),
  },
});
```

`GetWeather.result` is the Shape's half of a `data` entry: the Schema of a
`QueryResult` and its `initial`, `Pending`, or the placeholder's `Success`
when the placeholder takes no args, so the entry is never `null`.
`GetWeather.follow` is the Build's half: its `args`, from what the Instance
holds, and a `read` that follows the key in the cache. It sets what the
cache holds at once, when it holds an answer or a placeholder, and each
change after. A new key with nothing kept sets nothing: it leaves the
entry `changing`, the previous city's weather shown, until the answer
arrives. It sets `Pending` only after `QueryCache.clear()`, so what was
cleared is never shown again.

The Actor Requires `QueryCache`. In the browser Start provides it; an app
of its own gives `QueryCache.layer()` in its Layer.

## QueryResult

What the cache holds for one key, as a reader is set it: TanStack's
`status` and `fetchStatus` in one union.

```ts
type QueryResult<A, E, D = QueryDefect> =
  | { _tag: 'Pending' } // no value yet: an entry's initial, or set after a clear
  | {
      _tag: 'Success';
      value: A;
      fetching: boolean; // loading again behind it
      placeholder: boolean; // the Query's placeholder, not an answer
      stale: boolean;
      at: number; // when it arrived, ms since the epoch; 0 for a placeholder
    }
  | {
      _tag: 'Failure';
      error: E | D; // its own error, or what a defect came to
      value: A | null; // the last answer, if any
      fetching: boolean; // trying again
      failures: number; // how many tries in a row failed, defects counted
    };

type QueryDefect = { _tag: 'QueryDefect'; message: string };
```

A `run` that dies, throws or rejects is a `Failure` too, its `error` a
`QueryDefect` with the defect's message, reported in the console as well:
a reader never waits on it. A page's result is `QueryResult<A,
PageFailure, never>`: its Query turns a defect into a `PageFailure`, so a
page never sees a `QueryDefect`.

| TanStack Query                         | Kabuki                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `status: 'pending'`                    | `Pending`, the entry `initial`                              |
| `status: 'success'`, `data`            | `Success`, `value`                                          |
| `status: 'error'`, `error`             | `Failure`, `error`                                          |
| `data` kept after an error             | `Failure`'s `value`                                         |
| `fetchStatus: 'fetching'`              | `fetching`, on `Success` and `Failure`                      |
| `isStale`                              | `stale`                                                     |
| `dataUpdatedAt`                        | `at`                                                        |
| `failureCount`                         | `failures`                                                  |
| `placeholderData`, `isPlaceholderData` | the Query's `placeholder`, `placeholder`                    |
| `keepPreviousData`                     | the entry `changing`, always                                |
| a thrown error                         | a `Failure` whose `error` is a `QueryDefect`, also reported |

`QueryResult.schema(success, error)` is its Schema, a `QueryDefect` among
its errors, so a Snapshot keeps it and a saved History carries it;
`QueryResult.schema(success, error, { defects: false })` leaves it out, for
a Query whose `run` never dies.

## The Query cache

`QueryCache.layer({ staleTime, gcTime, maxEntries, store })` is provided
once, in the browser. It keeps one entry per key, outside the Snapshot:

- **Shares.** Every reader of a key shares its entry and one fetch at a
  time. A reload starts a new fetch in place of the one on its way, whose
  answer never lands.
- **Freshens.** An answer younger than its `staleTime` is shown and not
  fetched; an older one is shown `stale` and fetched behind it. An answer
  turns `stale` on its own when its time is up. A failed key is fetched
  again by its next reader.
- **Forgets.** A key no one reads is dropped `gcTime` after its last reader
  goes, and the least recently used past `maxEntries`, 50 unless said,
  never one being read, being fetched, seeded from a server, or prefetched
  and not read yet. With `maxEntries: 0` nothing no one reads is kept: a
  key goes as its last reader leaves, so Back to a page loads it again.

A fetch runs in the cache's own Scope, with the Capabilities of whoever
asked for it last: a reader leaving never stops it.

## Commands and Effects

An Update steers the cache with Commands, each ending with no Message. Each
is also an Effect, for a Worker, a Command or a Mutation of the app's own.

| Command, from an Update       | Effect                              | What it does                                                                         |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ |
| `GetWeather.reload(args)`     | `GetWeather.reloadEffect(args)`     | fetches the key again, fresh or not                                                  |
| `GetWeather.prefetch(args)`   | `GetWeather.prefetchEffect(args)`   | fetches it if it has no answer, a stale one or a failure                             |
| `GetWeather.set(args, value)` | `GetWeather.setEffect(args, value)` | sets its answer, as if it had just arrived                                           |
| none: a function is not data  | `GetWeather.patchEffect(args, fn)`  | changes its answer, if it has one                                                    |
| `QueryCache.reload({ tags })` | `QueryCache.reloadEffect({ tags })` | reloads every key the tags name                                                      |
| `QueryCache.clear()`          | `QueryCache.clearEffect`            | drops every answer, the store's too; the keys read are set `Pending` and fetch again |

The Effects wait for the answer; the Commands end when it lands, with no
Message. `GetWeather.patch(args, fn)` is neither: it is a patch, for a
Mutation's `optimistic`.

```ts
on: {
  Reload: (_, { model }) => ({ command: GetWeather.reload({ city: model.city }) }),
  ReloadAll: () => ({ command: QueryCache.reload({ tags: ['weather'] }) }),
  SignOut: () => ({ command: QueryCache.clear() }),
},
```

`QueryCache.clear()` is what a sign-out asks, so one person's answers are
never a copy for the next. Every reader of a key is set `Pending` at once,
the one time a read sets it, so no Actor shows what was cleared, and then
the new answer when it lands. A Router's Reload anew drops every answer too,
but through the cache's `forget`, which leaves what readers show until the
new answers land, as the page is held up to its delay.

## Tags

`tags`, from the args, are the names a key answers to. `QueryCache.reload({
tags })` and a Mutation's `invalidates` name them:

- a key being read is fetched again, its answer shown `fetching` meanwhile;
- a key no one reads is marked stale, so its next reader fetches it.

A page's Query answers to its page's own `tags` and `page:<dotted name>`,
as `page:Blog.Post`.

## Mutations

```ts
export const SaveNotes = Mutation.make('SaveNotes', {
  run: ({ id, notes }: { id: string; notes: string }) =>
    TasksApi.save(id, notes),
  optimistic: ({ id, notes }) => [
    GetTask.patch({ id }, (task) => ({ ...task, notes })),
  ],
  invalidates: ({ id }) => [`task:${id}`],
});

SaveNotes({ id, notes }); // Effect<void, SaveError, TasksApi | QueryCache>
```

A Mutation is a function from its args to an Effect, so it runs inside a
Command, a Worker or another Effect, and adds nothing an Actor must learn.
Run, it:

1. lays its `optimistic` patches over the keys they name, each run its own
   layer, so every reader shows them at once;
2. runs `run`, and ends with its answer;
3. on success, reloads the keys its `invalidates` tags name, taking its
   patch off each as its answer lands; a key it patched that no tag names
   keeps the patch, folded into its answer;
4. on a failure or an interruption, takes its patches off at once.

Whether it is running is the Actor's own business, so the History shows
it. The usual shape is a `Saving` State and a Command that ends with a
Message either way:

```ts
const save = Command.make('save', {
  args: Schema.Struct({ id: Schema.String, notes: Schema.String }),
  run: (args) =>
    SaveNotes(args).pipe(
      Effect.as({ _tag: 'Saved' as const }),
      Effect.catch(() => Effect.succeed({ _tag: 'Refused' as const })),
    ),
});

// in the Build
on: {
  Save: ({ notes }, { model }) => ({
    state: { _tag: 'Saving' },
    command: save({ id: model.id, notes }),
  }),
  Saved: () => ({ state: { _tag: 'Reading' } }),
  Refused: () => ({ state: { _tag: 'Failed' } }),
},
```

A save that can be cancelled is a Worker of the `Saving` State instead: a
Command is never cancelled, and leaving the State interrupts the Worker, so
the Mutation's patches go at once. A Cancel button is an Update that leaves
`Saving`.

```ts
states: {
  Saving: {
    workers: {
      save: {
        run: (self) =>
          Effect.gen(function* () {
            const { model, state } = yield* self.get;
            yield* SaveNotes({ id: model.id, notes: state.notes });
            yield* self.send({ _tag: 'Saved' });
          }),
      },
    },
    on: { Cancelled: () => ({ state: { _tag: 'Reading' } }) },
  },
},
```

## Persistence

A Query with `persist: true` writes each answer, encoded by its `success`
Schema, to the cache's `store`, and the cache reads them back when it
starts, so an answer outlives the tab:

```ts
QueryCache.layer({ store: QueryStore.indexedDb('acme') });
// or under Start
Start.app({ …, queryCache: { store: QueryStore.indexedDb('acme') } });
```

- `QueryStore.indexedDb(name)` keeps them in a database of that name; with
  no IndexedDB, as on a server, it keeps nothing. `QueryStore.memory()` is
  for tests.
- A kept answer is decoded the first time its key is read, and counts from
  when it arrived, so it may be stale already. One its Schema no longer
  reads is dropped.
- A store never fails: one that cannot read or write warns and carries on.
- `QueryCache.clear()` clears the store too.

## Time Travel and the server

A Query's answers live outside the Snapshot, and Time Travel needs none of
them: each value an Instance was set is a Data entry, so Replay and Seek
run no Query. Many Instances reading one key each get their own Data
entries.

Nothing reads on a server, so an Actor that reads a Query never asks for
`QueryCache` there. A page's Loader is the one read a server answers: Start
sets each page's `data.loader` before it draws, and the browser fills its
Query cache from those before the first read starts, so hydrating fetches
nothing. See [start.md](start.md#in-the-browser).

## Inside query

Why the code is as it is.

- **A fetch belongs to the cache, not to its reader.** It runs in the cache's
  own Scope, with the Capabilities of whoever asked last, so a reader leaving
  never stops it. A reload by tag names no Query and so knows no Capabilities:
  it uses those of a reader still there.
- **A reload replaces the fetch on its way.** The older answer was asked for
  earlier, so it may be out of date; it never lands.
- **What a server drew stays fresh while the page hydrates.** Every read
  starts again as a page hydrates, and would ask again for what is already on
  screen. So an answer seeded from the server counts as fresh, failure or not,
  for the first read and any that starts within its `dedupe` after it. A later
  read, a fetch, a `set` or a `clear` ends that, and readers are then told
  whether it is stale.
- **A prefetched answer is not dropped for the count.** Its page has not read
  it yet. It goes only after its `gcTime`.
- **A patch comes off as the new answer lands,** not when the write ends.
  Otherwise the old value would show for a moment in between. The reloads run
  in the cache, so the Mutation ends with its own answer and does not wait.
- **`Pending` is set once, after a `clear`.** At any other time a key with
  nothing kept sets nothing, so the last key's value can stay on screen.
- **`patch` is not a Command.** Its function is not data, and a Command's args
  must be.
- **The store is read once, when the cache starts.** Each answer is decoded
  only when its Query is first read, since only the Query has the Schema.
