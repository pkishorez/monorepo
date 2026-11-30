---
'@kestack/kabuki': patch
'@kestack/auth-toolkit': patch
---

A browser cache of reads, `@kestack/kabuki/query`, and a Page's Loader as one of its Queries. The Router holds no page data any more.

**Added**

- `@kestack/kabuki/query`: `Query.make`, a named cached read with its args, success and error Schemas, `run`, `placeholder`, `staleTime`, `gcTime`, `tags` and `persist`; its answer is a `QueryResult`, `Pending`, `Success { value, fetching, placeholder, stale, at }` or `Failure { error, value, fetching, failures }`, where a defect in `run` is a `QueryDefect` error. An Actor reads one through `data`: `GetWeather.result` in its Shape, `GetWeather.follow(...)` in its Build.
- `QueryCache`, a Capability, with `QueryCache.layer({ staleTime, gcTime, maxEntries, store })`: one shared fetch per key, stale copies shown and loaded again, keys no one reads forgotten. Commands `reload`, `prefetch` and `set` per Query, `QueryCache.reload({ tags })` and `QueryCache.clear()`, each also an Effect.
- `Mutation.make`: one write, as an Effect, with `optimistic` patches and the tags it `invalidates`.
- `QueryStore.memory()` and `QueryStore.indexedDb(name)`, for Queries that `persist`.
- `Page.define` takes `tags`, and the Actor's own `data`; a page with a Loader has `data.loader`, and `TaskPage.query` is its Query.
- `Start.app({ queryCache })`.

**Breaking**

- `Page.define({ data })`, the Loader's Schema, is `loader`.
- `props.status`, `info` and the `Status` type are gone: a page reads `data.loader`, whose value is a `QueryResult` with `error: PageFailure { reason, notFound }`. `LoaderEntry`, `PageFailure` and `PageQuery` come from `@kestack/kabuki/routing/types`.
- The Router's Data cache, its `cacheSize` option and `Loading.cached` are gone: the Query cache keeps page data, `QueryCache.layer({ maxEntries })` sizes it, and a tree with a page that has a Loader needs `QueryCache`, as `Layer.mergeAll(Loading.memory(routes, loaders), QueryCache.layer())`.
- `PlaceLoaded`, `PlaceFailed` and `PlaceRedirected` are gone; `Loaded` is `{ id }` and `Redirected` is `{ id?, route }`.
- `Router.define`'s `minimum` is gone: a page still loading when a move lands shows its answer as it comes, and a View that wants its loading screen to stay a while times it itself.
- `Root.startAt(url, known)` is `Root.startAt(url)`; `Root.fill(snapshot, answers)` sets the pages' answers.
- auth-toolkit's pages read `data.loader`, and its app sizes the Query cache with `queryCache: { maxEntries: 0 }`.
