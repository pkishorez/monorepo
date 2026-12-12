# @kestack/kabuki

## 0.0.6

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Kabuki is rebuilt around the Actor and its Blueprint. The app's data is now plain Snapshots and Histories, and one Runtime runs a Snapshot. Actors gain Operations, `data` reads and a browser Query cache, and static pages are drawn at build time. Most apps need changes to upgrade.

  **Breaking**

  - Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.
  - Update your imports. The 21 import paths are cut to 11.
  - Import types from `/types`, `/react/types`, `/routing/types` and `/start/types`. `@kestack/kabuki`, `/react`, `/routing` and `/start` now give values only.
  - Stop importing `/core/*`, `/react/view`, `/routing/page`, `/routing/router`, `/routing/capabilities`, `/routing/adapter`, `/routing/browser`, `/routing/tanstack`, `/start/app`, `/start/platform`, `/start/cloudflare` and `/start/nitro`. They are gone.
  - Import `Command`, `Stopped` and the rest from `@kestack/kabuki`.
  - Import `useLive` from `/react`.
  - Import `Loading`, `browser`, `tanstack`, `useElementScrollRestoration` and `useKeepScrollAnchor` from `/routing`.
  - Import `cloudflare()` and `nitro()` from `/start/vite`. Their `serve` functions are now `serveCloudflare` and `serveNitro` on `/start/server`.
  - Replace `Runtime.start(from, layer)` with `Runtime.make(actor, { snapshot, input, layer, running })`, or `Runtime.scoped` in Effect code.
  - Stop using `runtime.history`, `send`, `instance`, `workers` and `provided`. They are gone: a Runtime runs a Snapshot and keeps no History.
  - Send through `runtime.root` or `runtime.at(address)`. See the running work with `runtime.work()`. Use `follow(snapshot)`, `start()`, `stop()` and `dispose()`.
  - Keep a History as plain data beside the Runtime. `History.make` and its methods are replaced by `History.init(snapshot)`, `add`, `move`, `entry`, `entries`, `all`, `children`, `tips`, `snapshot`, `replay`, `compact`, `save` and `load`.
  - Start a History from a Snapshot. There is no Restore Message.
  - Expect saved Histories to stop loading. A saved History is now `{ start, entries, head }`, so one saved before no longer loads.
  - Check `'message' in entry` before reading a History entry's Message. An entry is now either a Message entry or a Data entry.
  - Read a Snapshot as `{ root, at }`, typed by its Actor.
  - Read an Instance's `address` instead of its `id`. An Instance also repeats its State's tag as `_tag`.
  - Rename `Snapshot.handle` to `Snapshot.next` and `Snapshot.instanceAt` to `Snapshot.at`.
  - Start again from init when a saved Snapshot is refused. A saved Snapshot now carries a `version`, and one saved before is refused.
  - Rename `queries` to `operations` in `Actor.define`, `Page.define`, `build`, the Blueprint and the live Instance. Call them as `instance.operations.name(args)`.
  - Answer Operations at the top of `build` only.
  - Read the `operation` asked from `Stopped`.
  - Rename the `Query*` types to `OperationSelf`, `OperationAs`, `OperationsIn`, `OperationDefinition`, `OperationSchemas` and `DeclaredOperations`.
  - Write `provides` as `provides: { capabilities: [Session], layer: (self) => Layer }`. Only the Capabilities you name reach descendants.
  - Use each slot name once per Actor. A State's Child can no longer take the name of one written at the top.
  - Use what `View.app`'s `useRuntime()` gives now: `runtime`, `history`, `window`, `keep`, `seeking`, `seek`, `toHead`, `fork`, `startOver`, `reopen`, `start`, `stop`, `failure` and `subscribe`. `show`, `shown`, `clear`, `branch`, `head`, `running`, `workers`, `provided` and `instance` are gone.
  - Rename `Page.define({ data })` to `loader`. (`data` now means the Actor's `data` reads, see Minor.)
  - Read a page's Loader result from `data.loader`, a `QueryResult` whose error is a `PageFailure`. `props.status`, `info` and the `Status` type are gone.
  - Remove `Router.define`'s `cacheSize` and `minimum`, and `Loading.cached`. The Router keeps no page data.
  - Add `QueryCache` to any tree with a page that has a Loader: `Layer.mergeAll(Loading.memory(routes, loaders), QueryCache.layer())`. Set its size with `QueryCache.layer({ maxEntries })`.
  - Time the loading screen in the View if it should stay on screen for a while.
  - Stop using `PlaceLoaded`, `PlaceFailed` and `PlaceRedirected`. They are gone.
  - Read `Loaded` as `{ id }` and `Redirected` as `{ id?, route }`.
  - Use only `startAt` and `href` from `Router.view(router, AppView)`. `routes`, `fill`, `seed` and `restoreScroll` are gone, and `Start.app` reads what a server needs itself.
  - Add `input: () => view.startAt()` if your app hands `browser()` or `tanstack()` to `View.app` itself. `View.app` no longer reads the browser's address, and a Router that routes in memory starts at its root.
  - Remove `render: 'static'` from pages. An app starts static, and a page says only `'dynamic'` or `'client'`.
  - List `paths` for a static place with params. A static Loader gets its path params only.
  - Make a page `dynamic` or `client` if its data depends on the query string.
  - Make sure your modules load in Node. The build runs the app in Node to draw static pages. Read anything only a deploy or a browser has when a Layer is built, not when a module loads.

  **Minor**

  - New `@kestack/kabuki/query` entry point, with its types at `/query/types`.
  - `Query.make` is a named, cached read.
  - `QueryCache` is a Capability with `reload`, `prefetch`, `set` and `clear`.
  - `Mutation.make` supports `optimistic` patches and `invalidates`.
  - `QueryStore.memory()` and `QueryStore.indexedDb(name)` store Queries that `persist`.
  - `Page.define` takes `tags` and `data`. `Start.app` takes `queryCache`.
  - An Actor can read outside values as `data`. Its Shape declares each entry's Schema and `initial`, and its Build says how to read it.
  - Each `data` entry is read as a `DataEntry`, `{ status, value }`, everywhere an Instance is read.
  - An Operation can `send` Messages to its Instance and wait `until` a test passes.
  - An Operation can answer with a `stream` instead of one `result`.
  - An Operation can name its failure with `error`.
  - New `@kestack/kabuki/fake` entry point, with its types at `/fake/types`.
  - `Fake.make`, `Fake.control` and `FakeWorld.make` fake the services an app uses, in plain Effect.
  - A FakeWorld builds its Fakes in the order listed. A Fake's Layer can use the services of the Fakes before it.
  - Stories, on `@kestack/kabuki/fake`. `Story.for(Actor)` writes one moment of the app in fake mode.
  - A Story has steps (a Message or a Fake's control) and an `expect` typed by the Actor.
  - A Story's `expect` can also read the world: each Fake's state, by its name.
  - Stories form a tree that follows the Actor tree, starting from the root Actor's openings.
  - `Story.list` gives each Story with its id.
  - `Story.play` opens the app on a fresh build of the world on a Stage. It runs the opening's controls before the app starts, plays the path to one Story, and returns what held as a plain Report.
  - An opening plays on the first Instance of its own Actor, searching from the root down. So a routed app's Stories play on its page.
  - `Story.stage(app, world)` is the Stage for an app in a browser. `Story.headless` is one for tests, from the root Actor or from a routed app's `Router.view` at a `url`.
  - `FakeWorld.make` takes the openings as `stories`.
  - `FakeWorld.Playing` tells a Fake's Layer it is being built to play a Story. A Fake that remembers across page loads can then load nothing.
  - `AppRuntime.reopen({ before, provide, running })` opens the app again as a page load would, with its Attachments still attached. It lets go of the Runtime and its Layer, builds the Layer again, runs `before` on it, and starts a new Runtime from init with a new History.
  - If reopening fails once the last Runtime is let go, the app opens again on its own Layer.
  - `actor.blueprint`, `Blueprint.at` and `Blueprint.handles` describe what an Actor is and does, as plain data.
  - `Actor.define` takes a `description`.
  - A State, Message or Emit case can be a `Schema.Struct` that keeps its annotations.
  - `Address` is an Instance's one canonical ID, with `parse`, `parent`, `place`, `within` and `check`.
  - `instance.try(message)` works out what a Message would do without sending it.
  - `Snapshot.changes` says what changed between two Snapshots.
  - `Snapshot.workers` lists the Workers the data asks for at an Instance.
  - `<Kabuki of={runtime | snapshot} view={AppView} />` draws a Runtime, or a Snapshot that ignores clicks.
  - New types for an Actor's parts written outside `build`, from its Shape: `InitOf`, `UpdatesOf`, `WorkersOf`, `SelfOf` and `InstanceOf`. Each narrows to one State when you name it.
  - `OperationsOf` types an Actor's answers to the Operations it declares. Write `{ … } satisfies OperationsOf<typeof Shape>` so each answer keeps the failure it is written with.
  - `ViewPropsOf`, from `/react/types`.
  - `/types` also gives `OperationsAsked`, `Answers`, `Level`, `Slot` and `Worker`, so a package that exports an Actor can write its declarations.
  - Static pages are drawn at build time. `vite build` writes their HTML and each place's Static Data. An unlisted static path is a `404`.
  - The server reads those files through the platform's `Host.files`. `prerender` is on `/start/server`.
  - The build writes the App Shell, which carries the root's Metadata.
  - The root page inherits its Render Mode like any other page. Under a `client` root, the server answers every URL with the App Shell, and paints `Start.app({ loading })` until the app is drawn.

  **Patch**

  - A Message costs far less in a large tree. An Instance is found by one walk down its Address, and only the Views whose Instance changed draw again.
  - `Router.Link` and `Router.Retry` no longer draw again on every move.
  - `useRouter` draws again only when what it holds changes.
  - What an Update Emits now plays right after it, before any Message already waiting. A Message and its Emits sit together in the History.
  - A stopped View still on screen keeps what `useChild` and `useChildren` last read of its Children.
  - The Router describes the Messages a link or Navigation sends it.
  - The Router writes a page's head tags with `appendChild`.
  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.

## 0.0.5

### Patch Changes

- [#111](https://github.com/pkishorez/monorepo/pull/111) [`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Definitions build their own Actor, Children are a plain object, and Queries are typed. **Breaking.**

  **Breaking**

  - `Actor.build(Auth, { … })` → `Auth.build({ … })`, and `Page.build(…)` → `Items.build({ pages })`. `Actor` is now just `define` and `child`.
  - `children` is a plain object of `Actor.child(…)` slots, each typed by the level it sits in:
    `children: { rows: Actor.child(RowLive, { each, input, props, emits }) }`.
    A hand-written `{ actor }` slot no longer compiles.
  - A Query is declared in `define` and answered in `build`; args and answer are checked against their Schemas:
    `queries: { peers: { args: { room: Schema.String }, result: Schema.Array(Schema.String) } }` in `define`,
    `queries: { peers: (self, { room }) => … }` in `build`.
  - `send` returns what happened to the Message, `'handled' | 'ignored' | 'queued' | 'refused'`, instead of `true` / `false`.
  - `running.query(id, name, args)` is removed: use `instance.queries`.
  - Types in `core/actor`: `ChildOf` → `MakeChild`, `Query` → `Answer`; `Declared` and `DeclaredQueries` are new; `Stopped.query` is optional.

  **New**

  - `instance.until(test)` waits until the Instance's data passes `test`, narrowed to match, and fails with `Stopped` if it stops first.
  - devtools: the Blueprint shows each Query's args and answer.

- [#110](https://github.com/pkishorez/monorepo/pull/110) [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Child can tell its parent things (Emits), and an Update returns only what changed. **Breaking.**

  **New**

  - `emits` in a definition lists what an Actor may tell its parent. An Update returns `emit`, and the parent turns each into one of its own Messages:
    `Actor.child(LoginLive, { emits: { SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }) } })`.
    Use it instead of a Capability that exists only so a Child can call back. Each one shows in the History as its own entry.
  - `define` takes a Schema's fields directly: `model: { count: Schema.Number }`, `message: { Added: {}, Removed: { id: Schema.String } }`.

  **Breaking**

  - The Model is always a struct, and an Update's `model` holds only the fields that change: `{ model: { draft: text } }`. When nothing changes, the Model stays the same object and its Views don't redraw.
  - `state: { … }` → `states: { … }`.
  - `Router.app` → `Router.view`: `View.app(Router.view(router, AppView), { layer })`.
  - std-toolkit: `Replicas.child([…])` → `Actor.child(Replicas.actor([…]))`.

- [#113](https://github.com/pkishorez/monorepo/pull/113) [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Lists can restore their own scroll position from an anchor, not just a pixel offset.

  **New**

  - `useKeepScrollAnchor({ id } | { getElement })`, from `routing/router`, saves an anchor (any JSON, such as the top item and its offset) with the current history entry.
  - `useElementScrollRestoration` returns it as `anchor` on Back, Forward and reload. An element with an anchor is left for the list to restore once it has drawn.

  **Fixed**

  - A list that read its saved position before the router knew the history entry got nothing on page load. It now gets it once the entry is known.

- [#107](https://github.com/pkishorez/monorepo/pull/107) [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Kabuki's import paths are reorganized. **Breaking.**

  Where things live now:

  | Path                          | Gives                                            |
  | ----------------------------- | ------------------------------------------------ |
  | `@kestack/kabuki`             | `Actor`, `Command`, `History`, `Runtime`         |
  | `@kestack/kabuki/react`       | `View`, `useChild`, `useChildren`                |
  | `@kestack/kabuki/routing`     | `Page`, `Router`, `Navigation`, `useRouter`      |
  | `@kestack/kabuki/start`       | `Start`                                          |
  | `@kestack/kabuki/<layer>/<x>` | one value and all its types, e.g. `core/runtime` |

  **Breaking**

  - `toReact(actor, view, layer, options)` → `View.app(view, { layer, ...options })`. `layer` is optional when nothing is required.
  - Moved: `Stopped` → `core/runtime`, `useLive` → `react/view`, `useElementScrollRestoration` → `routing/router`, `Router.memory` / `Router.cached` → `Loading.memory` / `Loading.cached` in `routing/capabilities`, `handle` / `instanceAt` / `isMany` → `Snapshot.*` in `core/snapshot`.
  - Renamed types: `Page.NotFound` → `NotFoundError`, `Page.Redirect` → `RedirectTo`, `Start.DocumentProps` → `DocumentProps` from `start/app`.
  - Shorter adapter paths: `routing/browser`, `routing/tanstack`, `start/cloudflare`, `start/nitro`.
  - Removed: `Replay`, `outcomeOf`, `init`, `restore`, `isRestore`, `isHistory`, `lazyOf`, `RUN`. Use `history.seek`, `history.snapshotAt` and `history.outcome`.

## 0.0.4

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747) Thanks [@kishorenuma](https://github.com/kishorenuma)! - An app whose root needs Input no longer crashes when mounted again.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `toReact` and `Start.app` take `attach`: Attachments that run with the app in a browser. `AppRuntime` gains `subscribe`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`110f14f`](https://github.com/pkishorez/monorepo/commit/110f14f798dde8057ee65e101325128102968291) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Fork carries on at its Step's own page instead of the address the tab was left on. `Start.app` takes `name`; without it every Start app is called `Router`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Runtime's `provided(id)` lists the Capabilities an Instance provides. A built Actor keeps its Schemas under `schemas`.

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - - Kabuki Start serves `/_kabuki/pages` and `/_kabuki/shell` for whatever stands in front of the app, and runs anywhere Nitro does.
  - Breaking: `Start.app({ router, view, document, layer })` and `Start.server(...)` each take one object.
  - Queries ask a live Instance a question; `running.instance()` reaches a running app from outside.
  - Breaking: `Navigation.reload` is a function, `reload({ anew, hold })`.
  - An Actor's type is slim, so deep apps emit declarations; doors export only what is used.

## 0.0.2

### Patch Changes

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`cb8daac`](https://github.com/pkishorez/monorepo/commit/cb8daaca0574b1c80bea06da0435ff4cfbe114d1) Thanks [@pkishorez](https://github.com/pkishorez)! - A Child is written as a Worker is: `children: { rows: { actor: Row, each: ({ model }) => model.ids, input: (_, id) => …, props: ({ model }, id) => … } }`. `invoke` and `Actor.many` are gone: a Child is always there, there `while` a test holds, or one per key `each` names, and its `input` and `props` take the parent's data and its key. A `while` Child is new, and comes back as a fresh Instance; a parent's View types it as a Handle or `undefined`. An outlet's `children` now carries everything, so `invoke: outlet.invoke` is dropped and the outlet is spread beside the Actor's own Children.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`78aa972`](https://github.com/pkishorez/monorepo/commit/78aa972696c33baa0f0ad3521bb454c17537ef4c) Thanks [@pkishorez](https://github.com/pkishorez)! - An Actor is written in two steps that can live apart: `Actor.define(name, { input, props, model, state, message, requires })` says what it is, and `Actor.build(Definition, { init, on, state, children, workers, provides })` how it behaves; `Actor.make(…).build(…)` is gone. A page is the same: `Page.define({ path, params, query, data, render, metadata, pages, model, state, message, requires })` names the definitions of the pages under it, and `Page.build(Definition, { pages, … })` the build of each; `Route.page` is gone. A page is drawn with `View.make`, as any Actor is: `Route.view` is gone, and so is the Place written around each page, so `self.children.X` is the page itself. The Router holds the data of every page on screen and hands each its own as `status`, and every page Requires `Navigation` without saying so. The router is defined from the root page's definition with `Router.define(App, { redirect, notFound, base, delay, preload, preloadDelay, …scroll restoration })`, which imports no build, so a page's build moves the app with `Router.push(router.X())`: the function form of a move is gone. The root page's own `metadata` replaces the tree's. `Router.app(router, AppView)` and `Start.app(router, AppView, { document, layer })` take the router and the View of the root page's build. `Route.notFound()` and `Route.redirect()` are `Page.notFound()` and `Page.redirect()`; `usePending()` is `useRouter().pending`. `View.lazy(Actor, () => import(…))` takes the Actor it draws, so the router preloads a page's code by its build. Every View carries the Actor it draws, and a new Instance in the same place is drawn with fresh React state.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`13fa549`](https://github.com/pkishorez/monorepo/commit/13fa54979520c64fa87ac8ae576a5f6bdb4cd4f6) Thanks [@pkishorez](https://github.com/pkishorez)! - The Router gives every history entry a key no earlier page load gave, and keeps the key an entry already holds: the entry a page opens at after a reload, and one from before it that Back lands on. Before, every page load counted keys from `0` again, so after a reload a new entry could take the key of an old one.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`bf66a56`](https://github.com/pkishorez/monorepo/commit/bf66a566d0c102e1892766f321c93dad264b3b79) Thanks [@pkishorez](https://github.com/pkishorez)! - Every page's `status` has `info`, good to know and never needed to draw: its `render` and `staleTime`, and once `Ready`, where its data came `from` (`server`, `browser` or `cache`), when it `arrivedAt`, when it is `freshUntil`, `null` for a static page, and how long it `took`. The data a server drew the page with is fresh from when the server loaded it. `Router.define(App, { cacheSize })` sets how many copies the Data cache keeps, 50 unless said; Start's browser reads it. The load behind a stale copy joins one already on its way, as a preload's, so a click during a preload of a stale page loads it once.

- [`f2462af`](https://github.com/pkishorez/monorepo/commit/f2462af9b7e78e8a817111cd07a6193a90984560) Thanks [@pkishorez](https://github.com/pkishorez)! - A History can keep a Window: `History.make(actor, { window: 100 })`, `toReact(..., { window: 100 })`, or `history.keep(n)` at any time, even while the app runs. Entries older than the Window Compact into a Restore of the Snapshot right after them; `history.keep(null)` keeps every one again from then on. Saved Histories' ids now rise but may skip, and `history.has(id)` says whether an entry is still there. The Kabuki DevTools Timeline gets a Window field. `toReact` remembers a changed Window in `localStorage` under the app's name, so it outlasts a reload.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`fd94bc0`](https://github.com/pkishorez/monorepo/commit/fd94bc006a15b5960ea67ade3dfb333b1e7b6fce) Thanks [@pkishorez](https://github.com/pkishorez)! - A page is an Actor with a place in the URL: `Route.page({ path, params, query, data, render, metadata, pages, model, state, message, requires }).build(…)`, drawn with `Route.view(Page, …)`, and the Routes are read down from the root page with `Route.tree(() => App)`. Kabuki writes a Place around each page that loads its data and hands it in as `status`, `Loading`, `Failed` or `Ready { data, refreshing }`; a page takes no Input and draws all three itself. Child pages are the page's Children, a page with pages is a place on its own when the URL ends at it, and a parent and its page load side by side. `Route.path`, outlets, pending and failed screens, `Routes.X.props` and `Router.app`'s `failed` and `pending` options are gone. The Router holds a move up to 150ms, then lands with each new page loading. `Router.cached` adds the Data cache, which Start's browser uses: Back, a link to a page seen before and a preload show its copy at once. `Router.Link` preloads on hover, once in view, or never; `Router.preload`, `Router.reload` and `Router.Retry` are new. A move takes a Route or a function that makes one, `Router.push(() => Routes.X())`, so a page's Update can use the Routes it is part of. A single Child can name a `key`, and is made again when it changes. The Loader RPC answers each place on its own line as its Loader is done, and Start draws a page whose Loader broke or found nothing failed, with a `500` or `404`, and a client page loading.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`2ba4537`](https://github.com/pkishorez/monorepo/commit/2ba4537b0ab0f5a22105f62a6c635a6dd64614ef) Thanks [@pkishorez](https://github.com/pkishorez)! - A page an outlet serves can name a `pending` and a `failed` screen. A move still loading after 150ms lands early, so the slot of the place it waits on shows its pending screen, kept for at least 300ms; `Router.app` takes `pending: { delay, minimum }` to change both. A move whose Loaders break no longer does nothing: it lands, marked failed, and the slot shows the page's failed screen, or the one given to `Router.app` as `failed`, which also serves pages drawn by a function; with neither, the page shown stays. `useRouter().failed` says why, and a link to the same Route tries again. An outlet's function now gets each screen as its own page, with `showing` saying which.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`db8d448`](https://github.com/pkishorez/monorepo/commit/db8d448b3f2cef855f704596f2cc5991ced11c14) Thanks [@pkishorez](https://github.com/pkishorez)! - `Page.redirect` takes `{ permanent: true }`, which a server answers with a `308` rather than a `302`, and a whole URL outside the app, `Page.redirect('https://…')`, which a server answers with a `302` to it and the browser leaves for in place of the entry. A Loader's Redirect is typed to a Route of its own router. An Adapter's `leave` takes `{ replace }`. A redirect's URL the browser hears while its Route is already on screen is now replaced in the address. A query no page reads, like `?utm_source=`, is left in the address as it is; each move the app makes writes its Route alone.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`a1037fe`](https://github.com/pkishorez/monorepo/commit/a1037fe03e52badd0eb8d71ac81c87bbf007b5a1) Thanks [@pkishorez](https://github.com/pkishorez)! - Add routing, in `@kestack/kabuki/routing`, a layer core never imports. Write every place once with `Route.tree` and `Route.path`; put `Router.app` above the app's root, and it holds the history, hands the current Route down as Props, and takes every move as one Message. A node with child Routes serves them with its `outlet`. It routes in memory by default; give `browser()` from `@kestack/kabuki/routing/adapter/browser` or `tanstack()` from `@kestack/kabuki/routing/adapter/tanstack` in the Layer to put the address in the URL. `toReact` takes the root's Input as a new `input` option, read once when the app first makes its History, and core exports the types `Actor.make(...).build` is checked with.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`ccb8fde`](https://github.com/pkishorez/monorepo/commit/ccb8fde624c92bb445cf422ba2db719a3f0e4965) Thanks [@pkishorez](https://github.com/pkishorez)! - Scroll restoration, as TanStack Router does it, with its options. `Router.app(Routes, View, { scrollRestoration: true })` keeps the window and every element the user scrolls per history entry: a new entry starts at the top, what stays on the page keeps where it was, and Back, Forward and a reload put it all back as the move lands. A replace is a new entry with a key of its own, so it goes to the top as a push does. `getScrollRestorationKey`, `scrollToTopSelectors`, `scrollRestorationBehavior` and `defaultHashScrollIntoView` tune it; a move says `resetScroll: false` to leave it all as it is, and `hash` with `hashScrollIntoView` to go to an element, on `Router.Link`, `Router.push` and `Router.replace`. An element is named by its `data-scroll-restoration-id`, else its path; `useElementScrollRestoration` reads what is kept for one. Under Start the page holds an inline script that puts scroll back before the app hydrates. The Router keeps each entry's `#hash`. Nothing scrolls while the app shows a past Step: `useLive()`, from `@kestack/kabuki/react`, says whether a View draws the app as it is now.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`3428d71`](https://github.com/pkishorez/monorepo/commit/3428d71ac531333a1da3ec48d3777cbf6b092636) Thanks [@pkishorez](https://github.com/pkishorez)! - The Data cache keeps the data a server drew the page with, as it keeps what the browser loads: Back to the first page shown is at once, with nothing loaded again, and its scroll is put back on a page that is whole. `Loading` takes an optional `keep`, which `Router.cached` fills.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`478ff35`](https://github.com/pkishorez/monorepo/commit/478ff35181a31706a333cd1108f3c0030289ef33) Thanks [@pkishorez](https://github.com/pkishorez)! - A page says how long a copy of its data stays fresh: `Page.define({ staleTime })`, in milliseconds, inherited by the pages under it, and `Router.define(App, { staleTime })` for every dynamic or client page that says none, 0 unless said. A move or a Preload to a page with a fresh copy in the Data cache shows it and loads nothing; an older copy is shown `refreshing` and loaded again behind it, and a Preload loads it again. A static page's data is fresh until the next deploy, so `staleTime` on it is refused. A Reload loads every page on screen whatever its Stale time. `router.every` lists each place's Stale time. A preload of the move the Router holds asks nothing.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`9eca385`](https://github.com/pkishorez/monorepo/commit/9eca385a8763f5c44acff676345c62d825af9c07) Thanks [@pkishorez](https://github.com/pkishorez)! - `Start.useRuntime()` reads the running app from the Document, so a Start app can draw Kabuki's devtools around itself. It is `null` on the server, which runs no app.

- [#66](https://github.com/pkishorez/monorepo/pull/66) [`7be2c3d`](https://github.com/pkishorez/monorepo/commit/7be2c3dc37fe98789be9c67ec6f36c6b66de67bd) Thanks [@pkishorez](https://github.com/pkishorez)! - Add Start, which serves a routed app from a Cloudflare Worker: `@kestack/kabuki/start` gives `Start.app(app, { document, layer })`, the app with its Document and what its Actors Require in the browser, `Start.layers<Env>().instance(…).request(…).visitor(…).loaders(loaders)` from `@kestack/kabuki/start/server`, the Loaders with what they Require on the server in three tiers (made once, made for each request, and made from the request itself for dynamic and client Loaders only), each Layer checked by type against what Requires it, `Start.ResponseHeaders` for a Loader's response headers, and the Document's `<Start.Head />` and `<Start.Scripts />`; `start({ platform: cloudflare() })` from `@kestack/kabuki/start/vite`, with the adapter from `@kestack/kabuki/start/platform/cloudflare`, finds the app's two files by name, `src/app` and, if it is there, `src/loaders.server`, and writes Start's handler, which knows no platform, and the server's and the browser's entries, so it deploys with Alchemy's `Cloudflare.Website.Vite` and no `main`. For a URL the Worker runs the Loaders of the places drawn on the server at once, draws every page from its Input with no Runtime, answers `308`, `302` and `404` as the Routes and Loaders say, keeps pages whose places are all static in the Cloudflare Cache under the build id, and serves the Loaders to the browser at `POST /_kabuki/load`. The browser hydrates from the saved History and preloads the lazy Views the server drew, which the plugin names by their module. `Router.app` now also gives its `routes`; `Route.tags` and `Router.usePending` are gone (use `usePending`); `useRouter<Route>()` and `usePending<Route>()` read the Router's Routes as the app's Route type; and the routing door no longer exports the `Place`, `PlaceSchema`, `Tag`, `Inputs`, `Wanted` and `RouterInput`, `RouterMessage`, `RouterModel` types. A page opened at a place drawn without its Input loads it once. `Start.useDrawn()` reads when and by which build the server drew the page, and whether the component asking was hydrated from it. `Route.tree` takes the root's `metadata` and the not-found Route's (`notFound`). An outlet keys each page, so a new page starts its React state afresh, and draws a client place in the browser alone, never on a server, Input or not. `Routes.place` is the Schema of every place's dotted name, and `Routes.every` and `Routes.places` give each name as that type; a missing Loader's type error names the places that need one. The Router starts loading the code of the lazy Views a move will draw together with its Inputs. In dev an edit to the app is a hot reload that carries on from its History, and under workerd the plugin scans the app's server files so the first page does not reload.

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - First release. An app as one tree of Actors outside React: each Actor a small state machine driven by Messages, one immutable Snapshot for the whole app, Effect running the work, and React only drawing it.

  - `Actor.make` declares an Actor's Schemas (`input`, `props`, `model`, `message`, `state`) and what it `requires`; `build` gives its behavior at the top and per State: `on` (the Updates), `children`, `invoke`, `provides` and `workers`. `Actor.many` declares keyed Children.
  - `Command.make(name, { args, run })` makes a Command once; an Update asks for it as plain data a test can compare.
  - `History` records every Message as a tree of Branches and replays to any entry. `Runtime.start(history, layer)` runs it. A History saves as plain JSON through the Actors' Schemas, so the encoded side of every Schema must be JSON-safe.
  - `@kestack/kabuki/react`: `toReact` draws the app and hydrates from a saved History, `View.make` draws one Actor, `useChild` and `useChildren` let a parent View read its Children, and `useRuntime()` reports a Runtime that failed to start or move as `failure`.
