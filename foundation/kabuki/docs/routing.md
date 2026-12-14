# Routing

`@kestack/kabuki/routing` adds routing to a Kabuki app without changing how
an app is written: a page is an Actor with a place in the URL, defined and
built as any Actor is, the Router is one Actor above them, and a page reads
its Loader's answer as its own `data.loader`, a [Query](query.md) kept in
the Query cache. Core never imports it. Why it is built this way is
in [ADR 0035](adr/0035-a-page-is-an-actor-and-its-place-loads-its-data.md),
[ADR 0037](adr/0037-a-page-is-defined-apart-from-its-build-and-the-router-holds-its-data.md)
and [ADR 0055](adr/0055-a-page-loader-is-a-query.md).

## Four pieces

```
Your pages and Views         Page.define, page.build, View.make     plain Kabuki Actors
Router definition            Router.define(App, { … })             read down from the pages: Schemas, URL ⇄ Route, Metadata, each page's Query
Router + Adapter             Router.view(router, AppView)          holds where the app is and every move; talks to the URL
Data                         the Query cache                       each page's Loader as a Query, read by the page as data.loader
```

### Where the code lives

```
src/routing/
  page/           page.ts: Page.define and a page's build; where.ts: the route a page is
                  handed; failures.ts: Page.notFound and Page.redirect; loading.ts, Loading,
                  which asks the Loaders, batched; query.ts, a page's Loader as a Query;
                  reads.ts, the pages a Route brings, with their Queries; moving.ts, Moving,
                  the Router's delay
    route/        Routes as data: node.ts (the types), values.ts, places.ts, url.ts,
                  metadata.ts, loader.ts (the Loaders' types); route.ts makes the Routes
                  from the pages; navigation.ts, how anything moves between Routes:
                  Navigation and its Commands
  router/         router.tsx: Router.view, the Actor and its View put together;
                  define.ts: Router.define; served.ts: what a server needs, serving();
                  view.tsx draws it; frame.tsx, what it draws around the app; context.tsx,
                  links, hooks, the Metadata in the document
    contract/     what a router's definition says, as its parts read it: its Routes and options
    actor/        the Router Actor: actor.ts tells it, shape.ts its Schemas, and one file
                  per job: urls, moves, loads, updates, workers and commands
      adapter/    where the URL lives
        contract/   the port each one fills
        shared/     how each one finds the Router's key on a history entry
        browser/    the browser's own history, browser()
        tanstack/   TanStack Router's history, tanstack()
    scroll/       scroll restoration, as TanStack Router's: kept per entry, put back after each move
  index.ts        what Start uses of routing
  public.ts, types.ts   what an app imports: @kestack/kabuki/routing and /routing/types
```

`page` uses `route`, below it, and knows nothing of the Router. `router` uses
`page` through its index, and only `actor` and what draws it know a move.
`page` and `router` use `query` for the Query cache. How the layers fit
together is in [story.md](story.md).

## A page

```tsx
export const Task = Page.define({
  path: '/tasks/:task',
  params: { task: Schema.String },
  loader: TaskData,
  tags: ({ task }) => [`task:${task}`],
  metadata: ({ task }, data) => ({ title: data?.title ?? `Task ${task}` }),
  model: { draft: Schema.NullOr(Schema.String) },
  state: { Reading: {}, Editing: {} },
  message: { Edit: {}, Typed: { text: Schema.String }, Saved: {} },
});

export const TaskLive = Task.build({
  init: () => ({ model: { draft: null }, state: { _tag: 'Reading' } }),
  on: {
    Edit: (_, { data }) =>
      data.loader.value._tag === 'Success'
        ? {
            model: { draft: data.loader.value.value.notes },
            state: { _tag: 'Editing' },
          }
        : {},
    Typed: ({ text }) => ({ model: { draft: text } }),
    Saved: () => ({ state: { _tag: 'Reading' }, command: Router.reload() }),
  },
});

export const TaskView = View.make(TaskLive, ({ data }) => {
  const result = data.loader.value;
  switch (result._tag) {
    case 'Pending':
      return <TaskSkeleton />;
    case 'Failure':
      return <Failed reason={result.error.reason} />;
    case 'Success':
      return <TaskBody task={result.value} />;
  }
});
```

A page is made in the two steps any Actor is. `Page.define` is
`Actor.define` with a place in the URL, and every field is optional: `path`,
`params`, `query`, `loader` (its Loader's Schema), `tags`, `render`,
`staleTime`, `metadata` and `pages`, then the Actor's own `requires`,
`data`, `model`, `state`, `message` and `operations`, each a Schema or what it
is made of, as `Actor.define` takes them. The definition's `build` takes how
it behaves, at the top and per State, as any Actor's does. A page with
nothing to do is still built, `Home.build()`, as long as it has no pages, no
State Schema and no init it needs. Every page has `Navigation`, and a page
with a `loader` has `QueryCache`: it never lists them in `requires`.

A page takes no Input: it exists before its data. It is handed Props:

- `params` and `query`: its own, typed from its Schemas.
- `route`: where it sits. `route.name` is its dotted name; `route.page` is the Route one level down, if the
  URL goes on; `route.params` every path param down to it, its ancestors'
  too, typed loosely; the root's `route.notFound` is the path of a URL that
  names no page.

A page with a `loader` reads its Loader's answer as `data.loader`, beside
its own `data`, if any: see [A page's data is a Query](#a-pages-data-is-a-query).
Its View draws each case of the `QueryResult` with a `switch`, and an Update
that keeps an editable copy reads `data.loader` and copies it into the
Model.

A page is drawn with core's `View.make(TaskLive, draw)`, as any Actor is.
`View.lazy(TaskLive, () => import('./task.view.tsx'))` loads its code when
first drawn, or when a move to it or a preload starts; that module
default-exports `View.make(TaskLive, …)`.

### Pages under a page

```tsx
export const Project = Page.define({
  path: '/projects/:id',
  params: { id: Schema.FiniteFromString },
  loader: ProjectData,
  pages: { Task, Files },
});

export const ProjectLive = Project.build({
  pages: { Task: TaskLive, Files: FilesLive },
});

export const ProjectView = View.make(ProjectLive, (self) => (
  <section>
    <ProjectHeader project={self.data.loader} />
    {self.children.Task && <TaskView instance={self.children.Task} />}
    {self.children.Files && <FilesView instance={self.children.Files} />}
    {!self.props.route.page && <Overview />}
  </section>
));
```

The definition names the definitions of the pages under it; the build names
the build of each, under the same keys. A build for every page is required,
built from that page's definition, or the build throws. Each key of `pages`
names a page under it, and is its name: `Project.Task`. Kabuki adds one
Child per page, by its key, beside the page's own: there while the URL names
it, and made again when its params change, so new params are a new page with
fresh state, and a new query is the same page. `self.children.Task` is the
task page itself. A page with pages is a place on its own when the URL ends
at it, so there is no index page: the parent draws what it shows there. A
parent decides where and whether its pages are drawn, and can draw one
whatever its own `data.loader`: a parent and its page load side by side.

### The router: read down from the root

```ts
export const App = Page.define({
  metadata: { description: 'Acme, the app' },
  pages: { Home, Blog, Projects },
});

export const router = Router.define(App, {
  redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
  notFound: { title: 'Not found', robots: 'noindex' },
  preload: 'intent',
  preloadDelay: 50,
});
```

The root page has no path and no `loader`; its own `metadata` is under
every place's. `Router.define` walks its `pages` down, from definitions alone: it
never imports a build or a View.

- `router.Projects.Task({ id: 4, task: 'a' })` is a Route value, `{ _tag:
  'Projects', id: 4, page: { _tag: 'Task', task: 'a' } }`; `router.Projects({
  id: 4 })` ends at the project. Params are checked by type. The type of any
  Route is `typeof router.route.Type`.
- `router.read(url)` and `router.path(route)` turn a URL into a Route and
  back. A URL that names no place, or a param that does not read, is
  `NotFound`. A redirect's path can hold params, handed to it as strings.
- `router.paths()` prints every place's path as written from the root. Two
  places at one path are refused when the router is made.
- `router.places(route)` lists the places on a Route's path, each with its
  dotted name, its key, what its Loader is handed and its Render Mode;
  `router.every` lists every place as Schemas, with its Stale time, which is what a Loader RPC is
  made from; `router.place` is the Schema of every dotted name.
- Made, it makes the Query of every page with a `loader`, `Task.query`:
  read before the router is made, it throws.

Its options are how the Router behaves too: `redirect`, `notFound` (the
not-found Route's Metadata, over the root page's), `base`, `delay` (how
long a move waits for its pages, 150 ms unless said), `preload`,
`preloadDelay`, `staleTime` (every dynamic or client page's that says none,
0 unless said), and the scroll options below. How many answers are kept is
the Query cache's to say: see [query.md](query.md#the-query-cache).

#### Moving from an Update

Since the router is made from definitions alone, a build can import it and
hand the Router the Route itself:

```ts
Saved: () => ({ command: Router.push(router.Projects({ id: 4 })) }),
```

The Route is typed in full: a page that does not exist, or a param of the
wrong type, does not compile. Definitions never import the router and builds
may, so the router's type never waits on a build's. Every move takes a Route:
`push`, `replace`, `backTo`, `preload`, and `Navigation`'s Requests in a
Worker.

A module that holds a page's definition and its build, and imports the
router, is imported by the router back. Then the router reads the root
lazily, when it is first used: `Router.define(() => App, { … })`. That
works as long as nothing reads the router while the modules load. When
nothing the router imports imports it back, `Router.define(App, { … })` reads
it at once.

#### Metadata

`metadata` is a value, or worked out from the page's params and query and its
Loader's answer, `undefined` until it is there. The deepest place that says a field
wins, field by field, Open Graph's too; the root page's is under them all.
`router.metadata(route or url, data)` is pure, so a server can call it. In
the browser the Router writes it again when a page's `data.loader` gets an
answer, not only on a move.

#### Data and Render Modes

`loader`, a Schema, says a page needs a Loader. Its Render Mode is when
that data is first known, and so where the page is first drawn: `static`, at the
build; `dynamic`, at each request, on the server; `client`, in the browser,
the server sending the page loading. Each is later than the one before, and
a page is never drawn earlier than the page above it. An app starts static,
so no page says it: `render` is `'dynamic'` or `'client'`, inherited by the
pages under it, the root's too. `dynamic` under a client page, where a
server draws nothing, is a type error on `Router.define` that names the
page, and an error when the router is made. So a URL is first drawn as its
deepest page says, and only its first drawing differs: every move after it
happens in the browser. Under a `client` root Start answers every URL with
the App Shell: see [start.md](start.md). Why is
[ADR 0050](adr/0050-a-page-is-never-drawn-earlier-than-the-page-above-it.md).

Set the mode once per section and let it inherit: a blog and its docs are
static, the app behind sign-in is client. A page shared by several modes,
as the root is, has no `loader`, or a static one, and sits above them. A
part of a static page that must be fresh, as a product's stock, is a page
under it that says `dynamic` or `client`, or a read of the page's own
`data`, in the browser: see [data.md](data.md).

`staleTime`, in milliseconds, is how long a page's Loader's answer stays
fresh in the Query cache once it arrives: see [Stale time](#stale-time). It
is inherited by the pages under it, and only a `dynamic` or `client` page
has one: a static page's data is fresh until the next deploy, so
`staleTime` on it is an error when the router is made.

#### Loaders

```ts
export default router.loaders({
  Guides: () => Docs.guides(), // static, no params
  'Guides.Guide': {
    // static, and its path names a param
    paths: () => Docs.paths(), // [{ guide: 'install' }, …]
    load: ({ guide }) => Docs.guide(guide),
  },
  Search: ({ q }, request) => Search.run(q, request), // dynamic
  Inbox: { load: (_, request) => Mail.inbox(request) }, // client; `{ load }` is the same
});
```

`router.loaders` is a typing helper and runs nothing: one Loader per place
whose page has a `loader`, by its dotted name, and no other, each written with the options
of its Render Mode. A Loader is the function that loads the place's data, or
`{ load }`.

- A **static** place's is handed every path param down to it, and never its
  query: the place is the same whatever the query, which the page reads as
  Props. One whose own path names params is `{ paths, load }`: `paths`
  answers every path it is at, each with every path param down to it, and
  only those are drawn; any other is not found. With no `loader` it is
  `{ paths }` alone. A static place with no params of its own lists none:
  it is wherever the page above it is.
- A **dynamic** or **client** place's is handed its query and the request
  too.

Each returns its data, or fails with `Page.notFound()` or
`Page.redirect(…)`, below; a defect breaks its page alone. Missing, extra or
wrong-typed is a type error that names the places. What Start does with
`paths` is in [start.md](start.md#at-the-build). A child that needs its
parent's data calls the same service; a request-scoped Layer makes it run
once.

### Redirects

A redirect sends the app somewhere other than the URL asked for. There are
two kinds, and the rule is: a move that never changes goes in the router; one
that depends on who asks goes in a Loader.

**In the router**, for a URL that is never a place: an old path, a renamed
section.

```ts
Router.define(App, {
  redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
});
```

A server answers a `308` to the Route's URL, with the query it had. In the
browser the URL is replaced, so Back never returns to the old one.

**In a Loader**, for a place this visitor may not see, or that has moved:

```ts
Page.redirect(router.SignIn()); // 302 to a Route of the app
Page.redirect(router.Blog.Post({ slug }), { permanent: true }); // 308
Page.redirect('https://accounts.example.com/sign-in'); // 302 out of the app
```

- A server answers a `302`, or a `308` with `permanent`, and never keeps it.
  Loaders run side by side, so the outermost place's Redirect wins.
- In the browser, during a move, the move goes on to the Route, as a push,
  or a replace if it was Back or Forward; eight Redirects in a row land on
  not found. For a page already on screen, reloading or with a new query,
  the Route replaces the entry. A whole URL is left for in place of the
  entry; in memory, the move is dropped and nothing is left.
- The Route is typed: a Loader can Redirect only to a Route of its own
  router. A URL must be whole, `http://` or `https://`: a path of the app is
  a Route.

**Guarding a section.** There is no guard: who may see a place is its
Loader's to say. Write the check once and have each Loader under the section
call it; a page with no `loader` has no Loader, and nothing to hide.

```ts
const signedIn = (request: Request) =>
  Session.viewer(request).pipe(
    Effect.flatMap((viewer) =>
      viewer
        ? Effect.succeed(viewer)
        : Effect.fail(Page.redirect(router.SignIn())),
    ),
  );

export default router.loaders({
  Account: (_, request) => signedIn(request),
  'Account.Settings': (_, request) =>
    signedIn(request).pipe(Effect.flatMap((viewer) => Db.prefs(viewer))),
});
```

A request-scoped Layer makes `Session.viewer` run once for the whole page.

**The query.** A Route holds only the query its pages read. A URL with more,
like `?utm_source=`, is left in the URL as it is, so a script on the
page can read it, and Back returns to it as the browser kept it; every move
the app makes writes its Route alone. A server keeps the query on a router
redirect's `308`; a redirect the browser follows writes its Route alone.

**Not yet.** A Loader cannot say where the visitor was going, for a sign-in
page to send them back: on a server's first drawing `request.url` is the
page's, but in the browser a Loader is handed the Loader RPC's request, at
`/_kabuki/load`.

## A page's data is a Query

There is no Actor around a page, and the Router holds no page's data. A
page with a `loader` reads its Loader's answer itself, as a `data` entry
named `loader` that Kabuki declares and reads for it: `LoaderEntry<A>`, a
`DataEntry` of `QueryResult<A, PageFailure>`. Its own `data` may not name
`loader`: that is a type error on `Page.define`, and an error when the
router is made.

| `data.loader`        | When                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `initial`, `Pending` | nothing kept for its args: a move that landed past its delay, a client page opened at, a Reload anew                |
| `ready`, `Success`   | its answer: `fetching` while it loads again behind it, `stale` once older than its Stale time, `at` when it arrived |
| `ready`, `Failure`   | not found, `error.notFound`, or broken, `error.reason`; `value` is the last answer, if any                          |
| `changing`           | the query its Loader reads changed: the last answer shown until the new one                                         |

A Loader that says not found, or breaks, fails its own page alone: the
pages above it draw as they are. A Redirect is the Router's, during a move
or loaded behind a page on screen: the page never sees one.

**`Task.query` is that Query, for anyone.** `Router.define` makes it, once
it knows the page's dotted name, its Render Mode and its Stale time:

- its args are every path param down to the page, and its query too unless
  it is static;
- its success is the page's `loader`, its error `PageFailure`,
  `{ reason, notFound }`;
- its `run` asks the server's Loader through `Loading`, every page asked
  for in the same moment in one request;
- its `staleTime` is the page's; a static page's never goes stale until the
  next deploy;
- its tags are the page's `tags` and `page:<dotted name>`.

Any Actor reads it, reloads it or patches it as any Query, and a Mutation
names it in `optimistic` and its tags in `invalidates`. See
[query.md](query.md).

```ts
const Rename = Mutation.make('Rename', {
  run: ({ slug, title }: { slug: string; title: string }) =>
    Posts.rename(slug, title),
  optimistic: ({ slug, title }) => [
    Post.query.patch({ slug }, (post) => ({ ...post, title })),
  ],
  invalidates: ({ slug }) => [`post:${slug}`],
});
```

## The Router: one Actor above the app

`Router.view(router, AppView)` makes the Router Actor from the router
definition and the root page's View; `AppView` must draw a build of the
router's root page, or it throws. Under Start an app writes
`Start.app({ router, view: AppView, document, layer })`, which calls it. Its Model
is the history, `entries` and `at`, each entry a Route, the last `move` and
the `pending` move it holds: no page's data. Its one
Child is the root page's build, named `App`; each page under it is named
after its key. Every move is one Message to it:

| Message          | Sent by                                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| `Pushed`         | a click on a `Router.Link`, or `Router.push`                                                    |
| `Replaced`       | `Router.replace`                                                                                |
| `Went`           | `Router.back` and `Router.forward`, `useRouter`                                                 |
| `WentBackTo`     | `Router.backTo`                                                                                 |
| `Arrived`        | the Adapter: Back, Forward, a typed URL, a fresh load                                           |
| `Loaded`         | the `load` Worker, once the Query cache has an answer for every page the held move brings       |
| `Waited`         | the `wait` Worker, when the move has waited its delay                                           |
| `Redirected`     | the `load` Worker, when a held move's page Redirects; the `redirect` Worker, a page on screen's |
| `RedirectedAway` | either Worker, when a Loader Redirects to a URL outside the app                                 |
| `Reloaded`       | `Router.reload`, `Router.Retry`, a link to the page shown                                       |
| `Preloading`     | a `Router.Link` that preloads, or `Router.preload`                                              |

A page's answers are not among them: each page's Data entries show them on
the Timeline.

It Provides `Navigation` to every page, so a page returns `Router.push(…)`
as a Command without listing it. An Actor under a page that moves the app
lists `Navigation` in its Requires.

### A move, held up to 150ms

A move to pages with a Loader not on screen is held: the page shown stays,
`useRouter().pending` says where it goes, and the `load` Worker asks the
Query cache for the new pages. A page with an answer, fresh or stale, needs
nothing more; one with none is prefetched. If every answer comes within the
delay the move lands, `Loaded`, with each new page `ready`, and no loading
screen shows: a page's read takes an answer that landed within the delay as
it is, and loads nothing again.

Past the delay the move lands anyway, `Waited`, and each new page with
nothing kept is `initial`, its read joining the fetch on its way, and
`ready` the moment its answer lands. Pages whose key, name and path params,
did not change are kept, with their state. A newer move drops an older
answer. `Router.define(App, { delay })` changes the 150 ms.

### The Query cache

The Router loads nothing itself and keeps nothing: each page's Query asks
`Loading`, which a server or a test answers by running the Loaders,
`Loading.memory`, and Start's browser by calling the Loader RPC, and its
answers are kept in the Query cache. Start provides the cache in the
browser; an app of its own gives one beside its `Loading`:

```ts
View.app(Router.view(router, AppView), {
  layer: Layer.mergeAll(Loading.memory(router, loaders), QueryCache.layer()),
});
```

A server never has one: nothing reads there. With no `Loading`, a page's
Query never answers, and the page stays `initial`.

- **Back, Forward or a plain link** to a page with a fresh answer starts it
  `ready` at once, and loads nothing; an older answer is shown `stale` and
  loaded again behind it.
- **A failure is kept** as the page's `Failure`, and its next read tries
  again: a link to it, Back to it, a Reload.
- **One fetch per key.** A page being loaded is joined, never asked for
  twice, by a move, a Preload or the page's own read. Pages asked for in
  the same moment are one request, each answered as it comes.
- **Forgetting** is the cache's: a page no one reads is dropped its
  `gcTime` after, and the least recently used past `maxEntries`.

The answer a server drew the page with is in the cache too, so Back to the
first page is at once: see [start.md](start.md#in-the-browser).

### Stale time

A page's answer is fresh for its Stale time from `at`, when it arrived; the
answer a server drew the page with arrived when the server loaded it. A
page's `data.loader.value.stale` says it is older.

```ts
const Feed = Page.define({
  path: '/feed',
  render: 'dynamic',
  loader: FeedData,
  staleTime: 30_000,
});
export const router = Router.define(App, { staleTime: 5_000 });
```

- A move or a Preload to a page whose answer is fresh shows it and loads
  nothing; an older one is shown `stale` and loaded again behind it.
- A page's own, else its parent's, else the router's: 0 unless said, so
  every answer of a dynamic or client page is loaded again when a page next
  reads it. A static page's is fresh until the next deploy. It is the page's
  Query's, `Feed.query.staleTime`; the Query cache's own `staleTime` is for
  other Queries.
- A Reload loads every page on screen whatever its Stale time.

### Reload and retry

`Router.reload()`, a Command, `useRouter().reload()`, or `<Router.Retry>`, a
button, reloads the Query of every page on screen, fresh or not: each
`data.loader` stays shown, `fetching`, and the pages, their Models and
States, are kept. A failed page shows its `Failure`, `fetching`, until the
new answer. A link to the page shown does the same. A Mutation whose
`invalidates` names a page's tags reloads only the pages it names.

`Router.reload({ anew: true })` is for when what the data belongs to
changed, as the signed-in account: the data shown is no one's any more, so
the Query cache is cleared, every answer and the store's too. The Router
holds it as a move, the data shown up to its delay at most. New answers
that come within it take the old ones' place, and the pages stay; past it,
each page with a Loader is made again, `initial` until its answer comes.
`{ anew: true, hold: true }` holds it until the new data comes, however
long, so no page shows it is loading and the new data takes the old's place
in one step. The Command ends once it lands, or once a move takes its place,
so the Update that asked shows the wait, as an Account Switch dims the page
it holds. A move made meanwhile loads its data anew too.

### Preload

`<Router.Link to={…} preload="intent" | "viewport" | false preloadDelay={…}>`
asks the Router to preload where it goes: on hover, focus or touch after the
delay, 50ms; once the link scrolls into view; or never. `'intent'` unless the
link or the router says. Each ask is a `Preloading` Message; the Router's
Command prefetches the Query of every page with a Loader on that Route, and
loads the code of its lazy Views, and nothing comes back: a page with a
fresh answer is not loaded. A preload of the page shown, or of the move
held, asks nothing. `Router.preload(route)` does the same from an Update. A
move during a preload joins it, and one after it shows the answer as its
Stale time says. With no Query cache, only the code is preloaded.

### The Adapter: where the URL lives

With no Adapter in the Layer, the app routes in memory: it starts at its root,
Back and Forward are `Went` Messages, and the URL is never read or touched.
That is the default, so a test, a story or a demo inside another page runs
the real router.

```ts
const AppRoot = Router.view(router, AppView);

View.app(AppRoot, {
  layer: Layer.mergeAll(AppLayer, tanstack()),
  input: () => AppRoot.startAt(),
});
```

With an Adapter, the Router writes each move to the URL with a Command,
stamping each history entry with a key, and a Worker hears the URL: a
Back lands on an entry the Router knows. A redirect, or a URL that is not how
its Route is written, is replaced. `startAt(url)` is the Router's Input at
a URL: what a server draws from, and how an app is drawn at the right page
from the first frame. With no URL it is the browser's: an app on an Adapter
gives it as `View.app`'s `input`, as Start's client does, since only an app
whose Layer holds an Adapter owns the URL. A server then sets each page's
`data.loader` with `serving(router, AppRoot).fill(snapshot, served)`, from
what its Loader came to, which `Start.app` does: see
[start.md](start.md#one-request).

Time Travel, in DevTools, draws a past Snapshot through a Runtime in
`mode: 'snapshot'`, where nothing runs, so the URL stays where the app is:
a past Snapshot is a drawing, and the Runtime stays where it is underneath.
Nothing fetches either: each page's `data.loader` is set by its Data
entries, so a past Snapshot shows the answer it had then, and Replay runs
no Query. A Fork restores the Runtime to a Snapshot and runs no Command, so
no move is written or gone again: the Worker that hears the URL starts
again with the Router's data, and puts the browser on the Fork's entry,
going Back or Forward to it if the browser kept it, else replacing the one
shown. Each page's read starts again too,
and finds its answer in the Query cache, or loads it.

## Scroll

```ts
export const router = Router.define(App, {
  scrollRestoration: true,
  // all optional:
  getScrollRestorationKey: ({ route, path, key }) => key, // `path` keeps one per URL
  scrollToTopSelectors: ['#main'], // reset on a new entry, rather than kept
  scrollRestorationBehavior: 'instant',
  defaultHashScrollIntoView: { block: 'start' },
});
```

Scroll restoration is TanStack Router's, option for option. Nothing on a
page says anything: the window and every element the user scrolls are kept
per history entry, the way a site of whole pages behaves.

1. **Track.** Every element the user scrolls, and the window, is kept with
   where it is, under the restoration key of the entry drawn: the entry's
   key unless `getScrollRestorationKey` says. An element is named by its
   `data-scroll-restoration-id`, else by its path in the document.
2. **Carry.** On a move to another key, what is still on the page keeps
   where it was: a list beside the post that opens. Never the window, nor
   what `scrollToTopSelectors` names: a container whose content a move
   replaces.
3. **Restore.** As the move lands, with whatever is drawn then, what is
   kept for the key it lands on is put back. With nothing kept for the
   window, a push or replace to a hash scrolls its element into view, else
   the window, and what `scrollToTopSelectors` names, go to the top. Back,
   Forward and a reload find what their entry kept. A replace is a new entry
   in the place of the one shown, with a key of its own, so it goes to the
   top as a push does, unless it says `resetScroll: false`.
4. **Save.** To the tab's session storage when the page is hidden, so a
   reload, and a duplicated tab, start from it. Under Start the page holds
   an inline script that puts it back before the app hydrates, so a reload
   never paints at the top first.

A move says otherwise for itself, as TanStack's do:

- `resetScroll: false`, on `Router.Link`, `Router.push` and `Router.replace`:
  restore nothing and reset nothing, as opening a post below its list on a
  phone, where the window must stay.
- `hash`: the element on the page it goes to, `href` ending `#part-5`.
  `hashScrollIntoView` says how it is scrolled into view; `false` leaves it.

`useElementScrollRestoration({ id } | { getElement })`, from `@kestack/kabuki/routing`, reads what is kept for
an element, or the window, on the entry drawn: for a virtual list that puts
itself back.

Such a list keeps an anchor with `useKeepScrollAnchor`, named the same way:
where it is in its own terms, as the item at its top and how far into the
view it is, anything JSON holds. Pixels go stale as items change height, or
as a list draws only some of them; an anchor does not. The list keeps it as
the reader scrolls, and reads it back with `useElementScrollRestoration` on
Back, Forward or a reload, as `anchor`. Scroll restoration then leaves that
element alone, neither putting it back nor sending it to the top: the list
puts itself there, once it has drawn what it needs. A scroll of the user's
keeps the anchor as it is; only the list changes it. A new entry starts
without one, as it starts at the top.

A page that lands still loading may be too short to reach where it was:
what is drawn as the move lands is what is restored, as in TanStack, and a
move held up to 150 ms for its data mostly lands drawn. Nothing scrolls
while the app shows a past Step. Why it follows TanStack is in
[ADR 0036](adr/0036-scroll-restoration-follows-tanstack-router.md).

An app on TanStack Router leaves TanStack's own scroll restoration off for
the route Kabuki is drawn on. An app that animates a page out, as
`AnimatePresence` does, turns the browser's scroll anchoring off around it,
`overflow-anchor: none`, and names the panes that go out and come in, with
`data-scroll-restoration-id`, so the two are never taken for each other.

## One click, a project to one of its tasks

1. `Router.Link` drew `<a href="/projects/4/tasks/a">`. The Router's View catches the plain click and Sends `Pushed`.
2. The project's key did not change, so only the task is new. The Router holds the move, and its `load` Worker asks the Query cache to prefetch `Task.query` for `{ id: 4, task: 'a' }`; the cache asks `Loading`.
3. It comes in 80ms, within the delay: the `load` Worker Sends `Loaded`, and the move lands. The project keeps its Model, its Workers and its `data.loader`, and its `pages` follow its Props: the task page is made, and its `data.loader` read finds the answer just landed and sets it at once, `ready`, in the same drain. No loading screen shows.
4. With an Adapter, the `write the URL` Command pushes the URL; the Router writes the task's Metadata once it is drawn.

## Guards

A guard is what a page draws. The root page draws sign-in in place of its
pages while signed out, and the URL stays what it is while the user signs
in. A Worker that reads `props.route.page` can `replace` a public page with
the dashboard once signed in. Pages exist whatever the root's State, so their
Workers run; a page whose work must wait for a user reads that from a
Capability.

## Not built yet

- Typed ancestor params: a page sees its own params typed, and `route.params` loosely.
- Blocking a move, as over unsaved changes.
- Moving focus on a move, for a screen reader, as scroll is put back.
- Starting a `client` page's data request from the document's head, before the code loads.
- One routed app per page: two Routers on one page would both write the URL.

## Inside routing

Why the code is as it is.

### Pages and their data

- **Pages ask in batches.** Every page that starts loading in the same moment
  is asked for in one request, sent on the next macrotask. The request runs on
  its own, so a page that stops waiting does not stop it for the others.
  Answers come back by name, so a batch that names one place twice is split.
- **An answer the move waited for is not asked for again.** A page's read
  starts just after its move lands, when a page with no Stale time is already
  stale. So an answer younger than the Router's `delay` is taken as it is. The
  Router tells pages that delay through `Moving`.
- **A read is keyed by the args as their Schema encodes them,** so a param
  that decodes to something JSON does not hold, as a `Date`, still has a key.
- **Two keys for one answer.** The Snapshot keeps a page's `data.loader` under
  its args alone. The Query cache keeps it under the Query's name and its args,
  since every Query shares the cache. A server sets the first.
- **A page's build is called `Page` until it is placed.** A page does not know
  its own key, so the page above it, or the Router for the root, names it, for
  devtools and errors.
- **A Reload anew makes each page with a Loader again,** so the data it showed,
  which is no one's any more, goes with it.
- **A page never sees a Redirect or a defect.** A Redirect is the Router's to
  follow, and a defect becomes a broken Loader.
- **A Redirect's URL is checked when it is made.** Its type asks for `http://`
  or `https://`, but a cast string could be a `javascript:` URL, which the
  browser would run.
- **A page learns its place from the router.** Its dotted name, Render Mode
  and Query are known only once `Router.define` has read the tree, and are
  handed back to the definition then.
- **Types: pages typed loosely name no page,** so there is nothing to walk and
  nothing to refuse. `Router.define` checks them again as it runs.

### Moves

- **On Back and Forward the history moves at once,** because the browser's URL
  already has. Only the drawing waits: the Route shown is kept apart while the
  move is held. Anything that replaces that move then starts from where the URL
  is.
- **Every entry's key is new,** in this page load and any before it: it starts
  with a name for the page load. A replace gets a new key as well, so what was
  kept for the entry it replaced is not taken for its own.
- **A URL the app did not write,** typed in or linked from the rest of the
  site, is an entry the browser already holds. It is taken as it is, even when
  it is the Route shown. An entry from before a reload keeps its key.
- **The Router's own write comes back** through the Adapter, and is ignored
  when it names the entry it is already on.
- **After a Fork, the Router's entry is the truth.** The Router is already
  attached, so the URL is put back to it rather than followed.
- **A Redirect behind a page on screen is dropped while a move is held.** The
  page it would replace is being left.
- **A held reload asks once, then waits a turn.** Sent while the Mailbox is
  still busy, its Message is queued, so the code yields before it reads what
  the Message did.
- **TanStack Router's history holds this site's URLs alone,** so leaving for
  another site goes through the browser.
- **The Router's own Build is typed loosely.** Its Schemas are made from the
  Routes as the app runs, so its Updates and Workers are typed by the Route
  instead.

### Drawing

- **A link is never drawn again by a move.** The Router draws on every Message,
  a preload or a page's data among them. What links read is an object that stays
  the same as long as the Router's View, and what `useRouter` gives changes only
  with what it holds.
- **Metadata follows the data of the pages drawn,** not only the move, since a
  title often waits for its page's answer. Every tag it writes is marked
  `data-kabuki`, so only those are replaced,
  and an app that routes in memory never touches the document.
- **A link to a spot on this page is the browser's to follow.**
- **`onClick={reload}` is safe.** A reload reads only its own options, so one
  handed a click's event reloads plainly.

### Scroll

- **The browser's own restoration is off while ours is on,** and is turned back
  on as the page is left. The two would otherwise scroll against each other.
- **Our own scrolling is ignored,** or it would be recorded as the user's.
- **What the tab saved may arrive late.** A list drawn on a page load can ask
  before the Adapter knows which entry the app opened at. It starts empty, and
  what was saved is put under whatever was kept since, which is newer.
- **An anchor is never carried to another entry.** Only the position is.
- **The inline script uses nothing from outside itself,** as it runs as a
  string in the page. It names elements as the Router does, so the two agree.
