# Routing

`@kestack/kabuki/routing` gives a Kabuki app places in the URL without
changing how an Actor is written. The Routes are a plain URL tree, written
apart from the Actors; every screen is a plain Actor; `Router.mount` joins
them once, at the renderer's own path, `@kestack/kabuki/react/routing`.
The Router is one Actor above the root, the only thing that
knows about URLs. Core never imports it. Why it is built this way is in
[ADR 0058](adr/0058-an-app-is-a-shell-and-static-pages-and-its-routes-are-written-apart-from-its-actors.md).

## Three pieces

```
routes.ts      Router.define, Route.at        the URL tree: no Actor, nothing drawn
your Actors    Actor.define, View.make        plain Actors, handed what they show as Props
mount          Router.mount(routes, tree)     joins each Route to a View; builds the Router above the root
```

## The Routes

```ts
// src/routes.ts
import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    Projects: Route.at('/projects/:id', {
      params: { id: Schema.FiniteFromString },
      children: {
        Task: Route.at('/tasks/:task'),
        Files: Route.at('/files'),
      },
    }),
    Blog: Route.at('/blog', {
      data: BlogIndex,
      metadata: { title: 'Blog' },
      children: {
        Post: Route.at('/:slug', {
          data: Post,
          metadata: ({ params, data }) => ({
            title: data?.title ?? params.slug,
          }),
        }),
      },
    }),
    Settings: Route.at('/settings', {
      query: { tab: Schema.optionalKey(Schema.String) },
    }),
  },
  {
    base: '/',
    metadata: { title: 'Acme' },
    notFound: { title: 'Not found', robots: 'noindex' },
    redirect: { '/posts/:slug': (r, { slug }) => r.Blog.Post({ slug }) },
  },
);
```

- A key is a Route's name, PascalCase. A child's path joins its parent's:
  `Task` is at `/projects/:id/tasks/:task`. A child path `/` is not
  allowed: the parent itself is the index, and its Outlet draws its
  `fallback`.
- `params` reads each `:name` with a Schema from text; a param with none is
  a string. A last `*name` is a splat, the rest of the path.
- `query` reads the query's fields. A key no Route declares is kept as
  written, in its place, such as `?utm_source`, a debug flag or a signed
  query someone else writes, like OAuth's: only the declared fields are put
  right. Every Route's match has the URL's whole query, as written, in
  `search`.
- `data` is the Schema of the Route's [Static Data](#static-data).
- `metadata` is the Route's title, description and sharing tags, or a
  function of its params, query and Static Data. They merge from the
  root's options down.
- `redirect` names paths that are never a place. A URL that reads as a
  Route but is not how it is written (a trailing slash) is replaced too.
- Matching: static segments beat params beat splats, then longer beats
  shorter. Two Routes with one pattern fail `Router.define`.

`routes` imports no Actor, so any Actor may import it to move the app.

### What `routes` gives

```ts
routes.Projects.Task({ id: 4, task: 'a' }); // a Route: every param and query field down to it, typed
routes.read('/projects/4/tasks/a'); // { _tag: 'Found', route, path } | Redirect | NotFound
routes.path(route, { hash }); // base + path + ?query
routes.dataOf(route); // each level's Static Data file, root first
routes.metadata(route, data); // merged Metadata
routes.list; // every Route definition, flat: name 'Blog.Post', pattern, params
routes.schema; // the Route's Schema, held in the Router's Model
```

A Route is plain data: one tagged level per place, each with its own
`params` and `query`, and `child`, the level under it or `null`. A Route
read from a URL whose query holds more than its declared fields keeps that
query in `search`, so `routes.path` writes it back as it came.

## The Actors

A screen is a plain Actor. It knows nothing of URLs: what it shows comes as
Props, and it moves the app with a Command.

```ts
export const Project = Actor.define('Project', {
  requires: [Navigation],
  props: { id: Schema.Number },
  message: { Closed: {} },
}).build({
  on: { Closed: () => ({ command: Router.push(routes.Home()) }) },
});
```

## Mount

```tsx
export const App = Router.mount(routes, {
  view: AppView,
  notFound: ({ path }) => <p>Nothing at {path}.</p>,
  error: ErrorView,
  routes: {
    Home: { view: HomeView },
    Projects: {
      view: ProjectView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Task: {
          view: View.lazy(TaskLive, () => import('./task.view.tsx')),
          props: ({ params }) => ({ task: params.task }),
        },
        Files: { view: FilesView, error: FilesError },
      },
    },
    Blog: {
      layout: BlogChrome,
      pending: <Spinner />,
      routes: {
        Post: { view: PostView, props: ({ data }) => ({ post: data }) },
      },
    },
    Settings: {
      view: SettingsView,
      props: ({ query }) => ({ tab: query.tab ?? 'general' }),
    },
  },
});
```

- The tree has the Routes' keys, every one and no other: a missing or
  extra key is a type error.
- `view` is the View of the Route's Actor. `props` makes its Props from the
  match: every param and query field down to the Route, and its own Static
  Data. An Actor with Props needs `props`; one with none can't have it.
  `input` is the same for its Input, read once when the Instance is made.
- `layout` instead of `view`: a plain component around the Outlet, with no
  Actor of its own.
- `pending` is drawn while the Route's Static Data loads; `error` if it
  failed, handed `error` and `retry`. Without one, the nearest above draws.
- The root `view` is drawn around everything; without it, the root draws
  its Outlet.

Each Route's Actor is a Child of the one above it, in a slot named by the
child Route's key, there while the URL names it: its Path is
`Router/app/Projects[…]/Task[…]`. New params make a new Instance; a new
query keeps it. A parent's Provides reach every Route under it.

What mount gives is the Router's View, with:

- `startAt(url?, data?)`: the Router's Input at a URL, the Adapter's when
  none;
- `preload(to)`: load the lazy Views and Static Data on a URL's or Route's
  chain;
- `routes`.

```tsx
export const ShopApp = View.app(App, {
  layer: Router.browser(),
  input: () => App.startAt(),
});
```

Under Start, `Start.app({ routed: App })` does this. `Story.headless(App,
world, { url })` plays Stories on it.

### The Outlet

A View draws the Route under its own with `<Router.Outlet />`. With none
under it, it draws its `fallback`; at the root, a URL that names nothing
draws mount's `notFound`. In development, a View whose Route has a child
and draws no Outlet warns once.

## Moving

| Command                             | What it does                                       |
| ----------------------------------- | -------------------------------------------------- |
| `Router.push(route, options?)`      | A new Entry after the one shown.                   |
| `Router.replace(route, options?)`   | A new Entry in place of the one shown.             |
| `Router.back()`, `Router.forward()` | Back and Forward.                                  |
| `Router.preload(route)`             | The Route's lazy Views and Static Data, for later. |

They need **Navigation**, the Capability the Router Provides below it: an
Actor that moves says `requires: [Navigation]`. `options` are `hash` and
`resetScroll`.

`Router.Link` draws `<a href>` for a Route, moves on a plain click, and has
`data-active` when the Route shown is it or under it (`exact` for only it).
It preloads on `intent` (50 ms of hover, focus or touch, the default),
`viewport`, or never (`false`).

`Router.useRouter<typeof routes>()` reads the Router from a component:
`route`, `notFound`, `navigating`, `move`, `metadata`, `canGoBack`,
`canGoForward`, and `push`, `replace`, `back`, `forward`, `go`, `preload`,
`href`.

`Router.useBlocker(when)` stops a move until the user says: a push or
replace is held; a Back or Forward is undone and held; `proceed()` makes
it, `reset()` drops it. A move held is dropped too when another is held
or its blocker unmounts, so a `Navigation.push` waiting on it ends. While
one is on, leaving the page asks too.

### The Router

The Router Actor's Model is its Entries (a URL, its Route or the path not
found, and a key from a counter in the Model), where it is in them, the
last Move, and each Static Data file it has loaded, as encoded JSON. A move
is one Message: `Pushed` from a push or replace, `Went` from Back and
Forward, `Arrived` when the Adapter moved,
`Loaded` and `NotLoaded` for a file, `Retried` to load one again. Static
Data no Entry within five of the current one needs is dropped after each
move, so the Snapshot stays small.

Its Workers listen to the Adapter and load the files the current Entry
needs. In `mode: 'snapshot'` they don't run, so a Snapshot draws any past
page with its data and never touches the URL.

### Where the URL lives

An **Adapter** in the app's Layer: none, the default, routes in memory, for
tests and Stories; `Router.browser()` is the browser's history, and keeps a
key and index in `history.state` so a blocked Back can be undone. Start
gives `Router.browser()`.

After a reload the Router keeps the key its entry already has, and counts
on past it, so the scroll saved for it comes back. Back or Forward to an
entry a load before this one wrote is a Back or Forward with that key, not
a push. An entry the Router never wrote, as an in-page `#anchor` link
makes, is counted one after the entry shown.

### Scroll and head

Always on, only while the app draws live, never while Seeking:

- Scroll: the window and every element with `data-scroll-id` is kept in
  `sessionStorage` per Entry, and put back on Back and Forward. A push or
  replace goes to its `hash` or the top, unless `resetScroll: false`.
- Head: after each move and each file loaded, `document.title` and the
  `[data-kabuki]` tags follow the Route's Metadata.

## Static Data

A Route with `data` has one JSON file per level and path:
`base + /_data + path + .json`, `/_data/index.json` for `/`. `/blog` is
`/_data/blog.json`; `/blog/hello` is `/_data/blog/hello.json`. A move loads
the files of each level it changes, all at once; a level whose params did
not change keeps its own. The Route's Actor is made only once its data is
there, decoded by the Route's Schema and handed to `props` as `data`.

The files come from the **StaticData** service, `fetch` by default. Give
your own in a test or a Story. Start's build writes them; see
[start.md](start.md).

Anything for one visitor is read in the browser, by the Actor that shows
it: through core's `data`, or Replica (`@kestack/replica-toolkit`).

## Inside routing

```
src/shared/routing/
  route/     the URL tree: Route.at, Router.define, read and path, data urls, Metadata. No Actor
  router/    the Router Actor, the Adapter (memory, browser), Navigation, its Commands, Blockers, StaticData
  mount/     Router.mount: derived Definitions with a slot per child Route; what an Outlet shows, what a Link does, head and scroll
  public.ts  @kestack/kabuki/routing
  types.ts   @kestack/kabuki/routing/types

src/renderers/react/routing/
  mount.tsx, outlet.tsx, link.tsx, hooks.ts   Router.mount, Outlet, Link, useRouter and useBlocker, drawn
  public.ts  @kestack/kabuki/react/routing: the Router above, with those
```

`route` imports only Effect. `router` imports `route` and core. `mount`
imports both, core and `shared/app`, and draws nothing: each renderer draws
what it says. Start imports routing; routing never imports
Start.
