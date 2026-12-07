---
'@kestack/kabuki': patch
---

Kabuki is rebuilt around the Actor and its Blueprint, the app's data as plain Snapshots and Histories, and one Runtime that runs a Snapshot. Actors gain Operations, `data` reads and a browser Query cache, static pages are drawn at the build, and most apps need changes to upgrade.

**Breaking**

- The `effect` peer is `^4.1.5`: install Effect 4.1.5 or newer.
- Import paths are cut from 21 to 11: `@kestack/kabuki`, `/react`, `/routing` and `/start` give values only, and their types are at `/types`, `/react/types`, `/routing/types` and `/start/types`. `/core/*`, `/react/view`, `/routing/page`, `/routing/router`, `/routing/capabilities`, `/routing/adapter`, `/routing/browser`, `/routing/tanstack`, `/start/app`, `/start/platform`, `/start/cloudflare` and `/start/nitro` are gone: `Command`, `Stopped` and the rest come from `@kestack/kabuki`; `useLive` from `/react`; `Loading`, `browser`, `tanstack`, `useElementScrollRestoration` and `useKeepScrollAnchor` from `/routing`; `cloudflare()` and `nitro()` from `/start/vite`; their `serve` functions are `serveCloudflare` and `serveNitro` on `/start/server`.
- `Runtime.start(from, layer)` is `Runtime.make(actor, { snapshot, input, layer, running })`, or `Runtime.scoped` in Effect code. A Runtime runs a Snapshot and keeps no History: `runtime.history`, `send`, `instance`, `workers` and `provided` are gone. Send through `runtime.root` or `runtime.at(address)`, see the work with `runtime.work()`, and use `follow(snapshot)`, `start()`, `stop()` and `dispose()`.
- A History is plain data kept beside the Runtime: `History.make` and its methods are `History.init(snapshot)`, `add`, `move`, `entry`, `entries`, `all`, `children`, `tips`, `snapshot`, `replay`, `compact`, `save` and `load`. There is no Restore Message: a History starts from a Snapshot. A saved History is `{ start, entries, head }`, so one saved before no longer loads.
- A History entry is a Message entry or a Data entry: read its Message after `'message' in entry`.
- A Snapshot is `{ root, at }`, typed by its Actor. An Instance's `id` is its `address`, and it repeats its State's tag as `_tag`. `Snapshot.handle` and `Snapshot.instanceAt` are `Snapshot.next` and `Snapshot.at`. A saved Snapshot carries a `version`, and one saved before is refused: start again from init.
- `queries` is `operations` in `Actor.define`, `Page.define`, `build`, the Blueprint and the live Instance: `instance.operations.name(args)`. Operations are answered at the top of `build` alone, `Stopped` names the `operation` asked, and the `Query*` types are `OperationSelf`, `OperationAs`, `OperationsIn`, `OperationDefinition`, `OperationSchemas` and `DeclaredOperations`.
- `provides` names what it gives: `provides: { capabilities: [Session], layer: (self) => Layer }`, and only the named Capabilities reach descendants.
- A slot name is used once per Actor: a State's Child can no longer take the name of one written at the top.
- `View.app`'s `useRuntime()` gives `runtime`, `history`, `window`, `keep`, `seeking`, `seek`, `toHead`, `fork`, `startOver`, `reopen`, `start`, `stop`, `failure` and `subscribe`. `show`, `shown`, `clear`, `branch`, `head`, `running`, `workers`, `provided` and `instance` are gone.
- `Page.define({ data })` is `loader`. `props.status`, `info` and the `Status` type are gone: a page reads `data.loader`, a `QueryResult` whose error is a `PageFailure`.
- The Router keeps no page data: `Router.define`'s `cacheSize` and `minimum` and `Loading.cached` are gone. A tree with a page that has a Loader needs `QueryCache`, as `Layer.mergeAll(Loading.memory(routes, loaders), QueryCache.layer())`, sized with `QueryCache.layer({ maxEntries })`. A View that wants its loading screen to stay a while times it itself.
- `PlaceLoaded`, `PlaceFailed` and `PlaceRedirected` are gone; `Loaded` is `{ id }` and `Redirected` is `{ id?, route }`.
- `Router.view(router, AppView)` gives only `startAt` and `href`: `routes`, `fill`, `seed` and `restoreScroll` are gone, and `Start.app` reads what a server needs itself. A Router that routes in memory starts at its root, and `View.app` no longer reads the browser's address: an app that hands `browser()` or `tanstack()` to `View.app` itself adds `input: () => view.startAt()`.
- No page says `render: 'static'`: an app starts static and a page says only `'dynamic'` or `'client'`. A static Loader is handed its path params alone, and a static place with params must list its `paths`. A page whose data depends on the query is `dynamic` or `client`.
- A build runs the app in Node to draw static pages, so modules must load there: read what only a deploy or a browser has when a Layer is built, not as a module loads.

**Minor**

- `@kestack/kabuki/query`: `Query.make`, a named cached read; `QueryCache`, a Capability with `reload`, `prefetch`, `set` and `clear`; `Mutation.make` with `optimistic` patches and `invalidates`; and `QueryStore.memory()` and `QueryStore.indexedDb(name)` for Queries that `persist`. `Page.define` takes `tags` and `data`, and `Start.app` takes `queryCache`.
- An Actor reads outside values as `data`: its Shape declares each entry's Schema and `initial`, its Build says how to read it, and each entry is read as a `DataEntry`, `{ status, value }`, everywhere an Instance is read.
- An Operation may `send` its Instance Messages and wait `until` a test passes, answer with a `stream` instead of one `result`, and name its failure with `error`.
- `@kestack/kabuki/fake`: `Fake.make`, `Fake.control` and `FakeWorld.make` fake the services an app uses, in plain Effect. A FakeWorld builds its Fakes in the order listed, and a Fake's Layer may use the services of the Fakes before it.
- Stories, on `@kestack/kabuki/fake`: `Story.for(Actor)` writes one moment of the app in fake mode, its steps, a Message or a Fake's control, and an `expect` typed by the Actor, which may also read the world, each Fake's state by its name, in a tree that follows the Actor tree from the root Actor's openings; `Story.list` gives each with its id, and `Story.play` opens the app on a new build of the world on a Stage, runs the opening's controls before the app starts, and plays the path to one Story, saying what held as a plain Report. An opening plays on the first Instance of its own Actor from the root down, so a routed app's Stories play on its page. `Story.stage(app, world)` is the Stage of an app in a browser, `Story.headless` one for tests, from the root Actor or a routed app's `Router.view` at a `url`. `FakeWorld.make` takes the openings as `stories`, and `FakeWorld.Playing` tells a Fake's Layer it is built to play a Story, so one that remembers across page loads loads nothing.
- `AppRuntime.reopen({ before, provide, running })` opens the app again as a page load would, its Attachments still attached: the Runtime and its Layer let go, the Layer built again, `before` run on it, and a new Runtime from init with a new History. One that fails once the last Runtime is let go opens the app again on its own Layer.
- `actor.blueprint`, `Blueprint.at` and `Blueprint.handles` say what an Actor is and does as plain data. `Actor.define` takes a `description`, and a State, Message or Emit case may be a `Schema.Struct` that keeps its annotations.
- `Address`, an Instance's one canonical ID, with `parse`, `parent`, `place`, `within` and `check`.
- `instance.try(message)` works out what a Message would do without Sending it; `Snapshot.changes` says what changed between two Snapshots; `Snapshot.workers` lists the Workers the data asks for at an Instance.
- `<Kabuki of={runtime | snapshot} view={AppView} />` draws a Runtime, or a Snapshot that does nothing on click.
- Types for an Actor's parts written outside `build`, from its Shape: `InitOf`, `UpdatesOf`, `WorkersOf`, `SelfOf` and `InstanceOf`, each narrowed to a State when named, `OperationsOf`, its answers to the Operations it declares, written `{ … } satisfies OperationsOf<typeof Shape>` so each answer keeps the failure it is written with, and `ViewPropsOf` from `/react/types`. `/types` also gives `OperationsAsked`, `Answers`, `Level`, `Slot` and `Worker`, so a package that exports an Actor can write its declarations.
- Static pages are drawn at the build: `vite build` writes their HTML and each place's Static Data, and an unlisted static path is a `404`. The server reads the files through the platform's `Host.files`, and `prerender` is on `/start/server`.
- The build writes the App Shell, which carries the root's Metadata. The root page's Render Mode is inherited like any other: under a `client` root the server answers every URL with the App Shell, and `Start.app({ loading })` is what it paints until the app is drawn.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.

**Patch**

- A Message costs far less in a large tree: an Instance is found by one walk down its Address, and only the Views whose Instance it changed draw again.
- `Router.Link` and `Router.Retry` no longer draw again on every move, and `useRouter` draws again only when what it holds changes.
- What an Update Emits is played right after it, before any Message already waiting, so a Message and its Emits sit together in the History.
- A stopped View still on screen keeps what `useChild` and `useChildren` last read of its Children.
- The Router describes the Messages a link or Navigation sends it, and writes a page's head tags with `appendChild`.
