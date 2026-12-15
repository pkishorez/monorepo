# A Page's Loader is a Query

Superseded by [ADR 0058](0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md): there are no Loaders and no Query cache.

**Status:** proposed

Builds on [ADR 0053](0053-an-actor-reads-data-from-outside-as-declarative-workers.md) and [ADR 0054](0054-the-query-cache-queries-and-mutations.md). Today the Router holds every page's data in its own Model, loads it with its own Worker, keeps it in its own Data cache and hands it down as `props.status`. A page's data is the one value in the app the server can give, but in the browser it is a cached, shared, stale-timed read like any other. So a Page's Loader becomes a Query, and the Router keeps its moves, not its data.

**A Page says its Loader's Schema as `loader`.** `Page.define`'s `data` field, the Schema of what the Loader returns, is renamed `loader`, since `data` is now every Actor's field. A page with a `loader` may say `tags`, from its params, for Mutations to name. `Page.define` and `Page.build` stay as they are otherwise, and `loaders.server.ts` and `router.loaders` do not change.

```ts
export const TaskPage = Page.define({
  path: '/tasks/:task',
  params: { task: Schema.String },
  loader: TaskData,
  tags: ({ task }) => [`task:${task}`],
  data: { weather: GetWeather.result }, // its own reads, if any
  model: { draft: Schema.NullOr(Schema.String) },
});
```

**The Loader's answer is the page's `data.loader`.** Every page with a `loader` has a `data` entry named `loader`, `DataEntry<QueryResult<A, PageFailure>>`, filled by Kabuki, so a page's own `data` may not name one: a type error on `Page.define` and an error when the router is made. A page without a `loader` has no such entry. `props.status` and `info` are gone: `QueryResult` says what `info` did, `at` and `stale`, and `render` and `staleTime` stay on the definition. `PageFailure` is `{ reason, notFound }`: a page draws its own not found, as a `Failure` with `notFound` true. A Redirect is still the Router's, before a move lands or after, so a page never sees one.

**`TaskPage.query` is that Query, for anyone.** Its args are the page's params, its query too when not static; its success is `loader`; its `run` asks the server's Loader, as a move does now; its `staleTime` is the page's, and a static page's never goes stale until the next deploy; its tags are the page's `tags` and `page:<dotted name>`. Any Actor reads it, reloads it or patches it as any Query, and a Mutation names it in `optimistic` and its tags in `invalidates`.

**The Router moves, the Query cache keeps.** A move works out the new Route's page Queries and asks the cache for them: a fresh copy is used as it is, a stale one shown and loaded behind, none loaded. It holds the move until they answer or 150ms pass, as now. A page that is still loading when the move lands is `ready` the moment its answer comes: the Router's `minimum`, which held a page's first answer back so a loading screen never flashed, is gone, as timing a View owns. A Preload is a prefetch. `Router.reload()` reloads the Queries of every page on screen; a Reload anew clears the cache. The Router's Model, its `place` Worker, its Data cache and `PlaceLoaded`, `PlaceFailed`, `PlaceRedirected` lose the page data; what it keeps is the Route, moves, redirects and scroll.

**Start fills `data.loader` before it draws, and the cache from it after.** On a request or at the build, Start runs each page's Loader as now and sets its `loader` entry in the Snapshot, keyed as its Query's key, a `Success` with the time it arrived, so the page is `ready` in the first drawing and never shows a spinner. In the browser, the Query cache is filled from those entries before the first read starts, so hydrating fetches nothing: every `loader` read restarts ([ADR 0053](0053-an-actor-reads-data-from-outside-as-declarative-workers.md)), finds a fresh copy, and sets nothing new. The page's other entries are `initial` on the server and in the first drawing alike.

## Considered Options

- **Keeping page data in the Router, beside the Query cache**: rejected. Two caches, two stale times and two ways to reload the same task.
- **`data.loader` filled by the page's own read only**, with no special case on the server: rejected. The page would draw a spinner on the server and fetch again on hydrating.
- **Keeping `data` for the Loader's Schema and naming the reads otherwise**: rejected. Every Actor's reads are `data`; the page's one difference is that the server fills one of them.
- **A Page's `data` reading only the URL**, so the Router can prefetch all of it: rejected. Only the Loader runs on the server, and its args are the URL by definition; a page's other reads are an Actor's like any.

## Consequences

- Every page with data changes: `data:` becomes `loader:`, and its View and Updates read `data.loader` for `props.status`.
- The Router's page data is no longer on the Timeline as `PlaceLoaded`; each page's Data entries show it instead.
- A page that copied its data into its Model for editing reads `data.loader` in the Update that starts the edit, as it read `props.status`.
- The browser needs `QueryCache` for any app with a page that has a `loader`; Start provides it.
- A page's read does not ask again for an answer that landed within the Router's delay, stale or not: it is the one the move that brought the page waited for, and a page whose Stale time is 0 would otherwise load twice on every move. A read that starts later, as on Back, follows the Stale time.
- A Reload anew that lands late, its delay over before every page it waits on has its answer, makes each page with a `loader` again, so none shows data that is no one's any more, and none keeps its Model. One that lands with its answers, held or in time, keeps its pages: they show the new data already.
- What a server drew a page with is fresh for the reads that start as the page hydrates, whatever its Stale time and however long ago it arrived, so hydrating never fetches. From the next read, move or reload on, the Stale time counts from when it arrived.
- A page the server drew failed, not found or broken, is filled into the cache failed, and its Loader does not run again as the page hydrates. A Redirect is never drawn, so never filled.
