# The Query cache, Queries and Mutations

Superseded by [ADR 0058](0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md): the Query cache leaves Kabuki; outside data is read with `data` and Replica.

**Status:** proposed

Builds on [ADR 0053](0053-an-actor-reads-data-from-outside-as-declarative-workers.md). Most values an app reads from outside are one-off answers from a server: a task, a search, the weather. Read with `data` alone, each Instance asks again, nothing is shared, nothing is kept when a screen closes, and nothing knows a save made an answer old. TanStack Query solved this for React; Kabuki gains the same, built on `data`, in a fifth subpath, `@kestack/kabuki/query`, which uses core alone and which routing uses. Core knows nothing of it.

**A Query is one named, cached read.** `Query.make` takes its name, the Schemas of its args, its success and its error, the Effect that answers it, and how long an answer is fresh:

```ts
export const GetWeather = Query.make('GetWeather', {
  args: Schema.Struct({ city: Schema.String }),
  success: Weather,
  error: WeatherError, // optional
  run: ({ city }) => WeatherApi.get(city),
  placeholder: ({ city }) => ({ city, temp: null }), // optional
  staleTime: 60_000, // default 0
  gcTime: 5 * 60_000, // default 5 minutes
  tags: ({ city }) => [`weather:${city}`], // optional
  persist: true, // optional, needs a store
});
```

**Its answer is a `QueryResult`, modelled on TanStack Query's `status` and `fetchStatus` in one union:**

```ts
type QueryResult<A, E> =
  | { _tag: 'Pending' } // no value yet for this key
  | {
      _tag: 'Success';
      value: A;
      fetching: boolean; // loading again behind it
      placeholder: boolean; // the Query's placeholder, not an answer
      stale: boolean;
      at: number; // when it arrived, ms since the epoch
    }
  | {
      _tag: 'Failure';
      error: E | QueryDefect; // its own, or what a defect in `run` came to
      value: A | null; // the last answer, if any
      fetching: boolean; // trying again
      failures: number;
    };
```

**An Actor reads a Query through `data`.** The Shape names the entry with `GetWeather.result`, its Schema with `initial` `Pending`, or the placeholder's `Success` when there is one, so a Query's entry is never `null`; the Build follows it with `GetWeather.follow`, the `args` and `read` of a `data` entry:

```ts
// Shape
data: { weather: GetWeather.result },
// Build
data: { weather: GetWeather.follow(({ props }) => ({ city: props.city })) },
```

The read sets what the cache holds for the key at once, when it holds a copy or a placeholder, and each change after. It sets `Pending` only after `QueryCache.clear()`: a new key with nothing kept leaves the entry `changing`, the previous city's weather shown, until the answer arrives. So `changing` is TanStack's `keepPreviousData`, and `placeholder` its `placeholderData`.

**The Query cache is a Capability, in the browser only.** `QueryCache.layer({ staleTime, gcTime, maxEntries: 50, store })` is provided once, by Start in the browser, or by an app's own Layer. It keeps one entry per Query and key, the name and the canonical JSON of the encoded args:

- **Shares.** Every reader of one key shares one entry and one fetch at a time.
- **Freshness.** A copy younger than its `staleTime` is shown and not fetched; an older one is shown, `stale`, and fetched again behind it, `fetching`.
- **Forgets.** A key no one reads is dropped `gcTime` after its last reader goes, and the least recently used past `maxEntries`, never one being read.
- **Keeps.** A Query with `persist` writes each answer, encoded by its Schema, to the `store`, `QueryStore.indexedDb(name)` in the browser, and the cache reads them back when it starts.

**Updates steer it with Commands, each ending with no Message:** `GetWeather.reload(args)`, `GetWeather.prefetch(args)`, `GetWeather.set(args, value)`, `QueryCache.reload({ tags })`, and `QueryCache.clear()`, which a sign-out uses. Each is also an Effect, `GetWeather.reloadEffect(args)` and the like, for Workers and Commands of the app's own. A patch takes a function, which a Command's args, being data, cannot hold: `GetWeather.patch(args, fn)` is a patch for a Mutation's `optimistic`, and `GetWeather.patchEffect(args, fn)` lays one from an Effect.

**A Mutation is one write, as an Effect.** `Mutation.make` gives a function from args to an Effect, so it runs inside a Command, a Worker or another Effect, and adds nothing an Actor must learn:

```ts
export const SaveNotes = Mutation.make('SaveNotes', {
  run: ({ id, notes }: { id: string; notes: string }) =>
    TasksApi.save(id, notes),
  optimistic: ({ id, notes }) => [
    GetTask.patch({ id }, (task) => ({ ...task, notes })),
  ],
  invalidates: ({ id }) => [`task:${id}`],
});

SaveNotes({ id, notes }); // Effect<what run answers, SaveError, TasksApi | QueryCache>
```

Run, it lays its `optimistic` patches over the cache at once, so every reader of those keys shows them; runs `run`; and on success reloads every key its `invalidates` tags name that is being read, marks the rest stale, and takes each patch off as its key's answer lands; a patch on a key no tag names is kept as the key's value, so nothing flashes back. On a failure or an interruption it takes its patches off at once. Whether it is running is the Actor's own business: the Update that asks for it moves to a `Saving` State, and the Message its Command ends with moves out, so the History shows the spinner. As a Worker, leaving `Saving` interrupts it and its patches go: a Cancel button for nothing.

## Considered Options

- **Naming it a Data cache and Loaders**: rejected for the browser half. A Loader is a Page's, on the server; this is the browser's cache of any read, and "Query cache" is what every reader of TanStack calls it. Core's own Query, outside code asking an Instance, is an Operation now ([ADR 0056](0056-outside-code-talks-to-an-actor-through-its-operations.md)).
- **A `Loading` case in the result**: rejected. Before an answer the entry is `initial` or `changing`, and a read that set `Loading` for a new key would drop the previous value `changing` keeps. `Pending` is the result's `initial`.
- **The cache in the Router**: rejected. Any Actor reads a Query, on a page or not; the Router uses the same Capability.
- **A Mutation as a Kabuki Command with its own ending Message**, as Replica's Action is: rejected. An Effect runs anywhere, and the Actor already has Commands to wrap it.
- **A pending flag the cache keeps per Mutation**, TanStack's `useMutationState`: left out for now. An Actor's State says it, and the History keeps it.
- **`paused` while offline, and `enabled: false`**: left out for now. Both would be a `fetching` flag on `Pending`.

## Consequences

- An Actor that reads a Query needs `QueryCache` above it; on a server, where nothing reads, it is never asked for.
- A Query's answers live outside the Snapshot. Time travel needs none of them: the Data entries keep every value an Instance was set.
- Many Instances reading one key each get their own Data entries.
- A defect in `run`, a die, a throw or a rejected promise, is reported and is a `Failure` too, so no reader waits on it: its `error` is a `QueryDefect` with the defect's message, counted in `failures`, the last answer kept. A `Failure`'s error is `E | QueryDefect`; a page's Query turns a defect into a `PageFailure`, so a page's result is `QueryResult<A, PageFailure, never>`.
- `QueryCache.clear()` drops every copy and sets every reader of a key `Pending` until the new answer lands: the one time a read sets `Pending`, so no Actor shows one person's data to the next. A Router's Reload anew drops every copy through the cache's `forget`, which leaves what readers show until the new answers land.
- `maxEntries: 0` keeps nothing no one reads: a key goes as its last reader leaves, so Back to a page loads it again. Eviction for the count never drops a key being read, fetched, seeded from a server, or prefetched and not yet read; those go after their `gcTime`.
