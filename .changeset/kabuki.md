---
'@kestack/kabuki': patch
---

Kabuki is rebuilt around the Actor and its Blueprint. The app's data is now plain Snapshots and Histories, and one Runtime runs a Snapshot. Actors gain Operations, `data` reads and a browser Query cache, and static pages are drawn at build time. Most apps need changes to upgrade.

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
- `FakeWorld.make` takes a `url` too: where a routed app's Stories start. A Story played in a browser moves the browser there first, so it plays the same from any page, and `Story.headless` starts there unless given its own `url`. `reopen` on `useRuntime()` takes the `url` it opens the app at.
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

- A Route's path keeps an `@` in a segment as it is, so a page at `/@ada` is written `/@ada`, not `/%40ada`.
- A Message costs far less in a large tree. An Instance is found by one walk down its Address, and only the Views whose Instance changed draw again.
- `Router.Link` and `Router.Retry` no longer draw again on every move.
- `useRouter` draws again only when what it holds changes.
- What an Update Emits now plays right after it, before any Message already waiting. A Message and its Emits sit together in the History.
- A stopped View still on screen keeps what `useChild` and `useChildren` last read of its Children.
- The Router describes the Messages a link or Navigation sends it.
- The Router writes a page's head tags with `appendChild`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
