# @kestack/kabuki

## 0.0.8

### Patch Changes

- [#183](https://github.com/pkishorez/monorepo/pull/183) [`4e2ed18`](https://github.com/pkishorez/monorepo/commit/4e2ed18c7449581a24fc73e24a6de72b111c9f92) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Add Direct HTML, a browser renderer with typed HTML and SVG, keyed Child Views and client routing. Import it through `@kestack/kabuki/direct/html` and `@kestack/kabuki/direct/html/routing`.

  Reduce memory used by Actor subscriptions and Direct HTML bindings. Keyed Children take a shorter path through initialization while keeping the same Paths and Snapshot format.

  Allocate Actor lifetimes only when needed and reuse prepared HTML for repeated conditional Views.

  **Breaking:** The Preact and Snabbdom renderers are removed, with all subpaths under `@kestack/kabuki/preact` and `@kestack/kabuki/snabbdom`. Migrate those Views to React, Lit or Direct HTML. Use React or Lit for server rendering.

  Reduce memory used by Direct HTML conditional text by sharing the parent View’s subscription.

  Reduce Direct HTML memory use by sharing cleanup information across template clones, deferring Message senders and handling single Children without a list.

  Check plain structs, lists and unions against their Schema faster. The same values are accepted and refused, with the same errors.

  Use less memory and time for each Instance: its lifetime, `send` and subscriptions are made when first used.

  Use less memory and time for each Direct HTML View: it watches its Instance itself and keeps event listeners on their elements.

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Fix**

  - A keyed Child whose key holds a lone surrogate, such as `'\uD800'`, no longer stops the Runtime with "URI malformed". Its Path writes the lone surrogate as `%uD800`, so any string key round-trips through a Path. Every other key is written as before, so saved Snapshots and DevTools ids keep working.

  `Fake.until(state, holds)` waits, in a Fake's Layer, until the Fake's state holds, and gives it: a reply held back until a control lets it go.

  **Breaking:** a Scene can mount one Actor alone, and act on and check the screen.

  - `scene.isolated(name, { input, props, steps, expect, see, emitted, next })` mounts a non-root Actor alone, the root of a Runtime of its own on the Fake World, with the Input and Props given and its Emits recorded. It goes at the top of a Child's own list: inside the app `scene.child` skips it, and the world keeps every one it reaches. Its id is `<Actor>:<slug>/…`. Making the world fails, naming the Scene, when one is in the root's list or below the top of a Child's list. Playing one whose tree needs a Capability the world does not give fails, naming it.
  - New steps: `scene.props(props)` hands the Actor mounted alone new Props; `scene.click(locator)` and `scene.type(locator, text)` act on the screen. New checks beside `expect`: `see`, a list of Locators and their checks, and `emitted`, the Emits the Actor mounted alone must have made, in order.
  - `Locator` is exported from `@kestack/kabuki/fake`: `Locator.role(role, { name })`, `Locator.label(text)`, `Locator.text(text)`, with `.disabled()`, `.absent()`, `.hasText(text)` and `.hasValue(value)`.
  - `Scene.list(world)` and `Scene.details(world)` take the world in place of its openings: pass `world`, not `world.scenes`. Each entry, and each Report and `ReportScene`, has a `kind`, `app` or `isolated`.
  - A Stage has an optional `screen`, and `open` takes an Actor to open alone. `Scene.headless` takes `screen: { element, draw }` to draw on a DOM, such as jsdom; without one, view steps and `see` fail with "needs a screen: play it in the browser". `Scene.stage` uses the page's `document`.
  - `Runtime.make` and `Runtime.scoped` take `emitted`, told each thing the root Emits.

  A root Instance may take Props, so any Actor can run as the root of its own Runtime, as a test or a tool needs.

  - `Runtime.make` and `Runtime.scoped` take `props` beside `input`, required when the root's Actor declares Props, live and in `mode: 'snapshot'`.
  - `runtime.setProps(props)` hands the root new Props, as a parent hands a Child new ones: its Children and Workers follow, and none of its rules runs.

  Isolated Scenes play in the browser, and DevTools shows how each Scene went.

  - `Scene.for(Actor, { view })` takes the Actor's View, for a browser to draw it alone. `Scene.stage` plays an isolated Scene by opening its Actor alone in place of the app's root, drawn with that View; without one it fails with "give Scene.for(Account, { view }) to draw it alone". Headless is unchanged.
  - `AppRuntime.reopen({ alone: { actor, view, input, props, emitted } })` makes and draws a Runtime of that Actor in place of the app's root, its Attachments still attached; a reopen without `alone` draws the app again. `before` now runs on the services the reopen built. `Drawing` has an optional `view`, and each renderer draws its root with it when given.
  - DevTools' Scenes drawer groups the Scenes under **App** and **Actors**, each Actor's isolated Scenes under its name, and marks a played row ✓ or ✗, with the reason under a ✗.
  - `kabuki_scenes` lists each Scene under its kind, `app` or `isolated`; `kabuki_play` plays both.
  - A Fake App's screens list each Actor's isolated Scenes under **Actors**, after the app's.

  **Breaking:** Stories are now Scenes, and an opening is written with `scene.opens`.

  To move an app:

  - Import `Scene` from `@kestack/kabuki/fake` in place of `Story`: `Scene.for`, `Scene.control`, `Scene.list`, `Scene.details`, `Scene.play`, `Scene.stage` and `Scene.headless` work as before. The types are renamed the same way: `Scene`, `SceneOf`, `SceneOptions`, `SceneSend`, `SceneChild`, `SceneRoute`, `ChildScenes`, `ListedScene`, `SceneDetails` and `ReportScene`.
  - Write each opening, each entry of the list given to `FakeWorld.make`, with `scene.opens(name, options)`. Making the world fails, naming the Scene, when an entry is a plain `scene(…)`, or when `scene.opens` is used below the top.
  - `FakeWorld.make(fakes, { stories })` is `{ scenes }`, and `world.stories` is `world.scenes`. A Report lists `scenes`, and its failure names its `scene`.
  - Move each Actor's `stories/` folder to `scenes/`, exporting `scenes`, and `tests/stories.test.ts` to `tests/scenes.test.ts`. In `monoverse.json`, the exception from `**/stories/**` is from `**/scenes/**`.
  - In DevTools, the Stories drawer is Scenes, the MCP tools `kabuki_stories` and `kabuki_get_fake_app_stories` are `kabuki_scenes` and `kabuki_get_fake_app_scenes`, `devtools kabuki --shots --story` is `--scene`, and `KabukiSession.stories` is `scenes`, failing with `SceneRefused`.

  `Story`, from `@kestack/kabuki/fake`, tests one Actor's logic alone, pure, in the shape of Effect UI's `Story`.

  - `Story.make(Actor, { input, props })` mounts the Actor as its parent would and gives a cursor: `send`, `resolve` what a running Worker, named by its key for an `each`, or Command reports, `props`, `childEmit` for a Child, `expectRunning`, `emitted`. No Worker or Command runs. When the test ends, an Emit not acknowledged, or a Command neither resolved nor acknowledged, fails it. `Story.start` is the same cursor with no end check.
  - `Story.check` runs generated Stories, checking an `invariant` and each `transition`, and shrinks a failing one into Story steps.
  - `Story.explore` tries every Story up to a `depth`, breadth first, and throws the shortest failing one as Story steps. With no `messages`, it sends every Message in the Shape. It returns `{ states, closed }`, and throws when more than `states` records are reached.
  - `Story.check` runs on an Actor with no Messages: it makes only the moves there are, Props, Workers and Commands, and with none it checks the `invariant` on the mount.
  - A function given for `workers` or `commands` is typed by the Actor's Messages, so `(key) => [{ _tag: 'Removed', … }]` needs no `as const`.

  A service worker tells every open page how far it has downloaded a newer build, and answers which build it holds with each file's size. The page's Status gains `UpdateDownloading` and `UpdateFailed`, `versionOf` asks a worker its version, and `pwaClient` is the page's one PWA client as an Effect.

  A worker says when its build was built and when its last file was saved: the `kabuki:version` answer and `versionOf` carry `builtAt` and `downloadedAt`. Start's `pwaWritten` tells a platform what the PWA build wrote, once the worker is written. `commandReply.version` takes one object.

  In `vite dev`, Start draws pages in its own server environment, so it works beside a plugin that takes Vite's `ssr` environment, such as Cloudflare's: Auth's pages failed with "ssrLoadModule requires the 'ssr' environment to be a runnable environment". The App Shell it draws in dev now links the app's stylesheets, as a build does, so it no longer flashes unstyled while the page loads.

  A FakeWorld holds Machines: sets of Fakes apart, each named `<machine>.<fake>`, whose services `world.machine(name)` gives to the programs that run on that Machine. Connect's fake world runs one Launcher and Connect server for each Computer this way.

## 0.0.7

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.

## 0.0.6

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Kabuki is rebuilt around the live Actor tree. Each Instance holds its own data, routing and Start draw static pages and an App Shell, and three parts are new: `data` reads, Operations and Stories. Most apps need changes to upgrade.

  **Breaking**

  Imports

  - Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.
  - Kabuki no longer needs React. What decides, at `/routing`, `/start/static`, `/pwa` and `/app`, imports no view library, and what draws with React is under `/react`. `react` and `react-dom` are optional peers.
  - Import `Start` from `/react/start`, `start` and `cloudflare` from `/react/start/vite`, and `PwaProvider`, `PwaHead`, `usePwa` and the PWA's other hooks from `/react/pwa`.
  - Import a `Router` that mounts or draws, with `mount`, `Outlet`, `Link`, `useRouter` or `useBlocker`, from `/react/routing`. Actors and Route files import `Route` and `Router` from `/routing`.
  - Import `registry` from `/app`, and `AppRuntime`, `AppSetup`, `Attachment`, `Failure` and `ReopenOptions` from `/app/types`.
  - Import values from each path, and types from its `/types` path.
  - `/core/*`, `/react/view`, `/routing/*` (`page`, `router`, `capabilities`, `adapter`, `browser`, `tanstack`) and `/start/*` (`app`, `platform`, `client`, `server`, `cloudflare`, `nitro`) are gone.

  Actors

  - Rename `queries` to `operations`, and call them as `instance.operations.name(args)`. Answer them at the top of `build` only.
  - Write `provides` as `{ capabilities: [Session], layer: (self) => Layer }`. Only the Capabilities named there reach descendants.
  - Use each slot name once per Actor.
  - Name an Instance by its `path`, not its `id`, such as `App/Inside:downloads/files[3]`.

  Runtime

  - Replace `Runtime.start` with `Runtime.make(actor, { input, snapshot, layer, running })`, or `Runtime.scoped` in Effect code.
  - Send through `runtime.root` or `runtime.at(path)`.
  - Call `child`, `try`, `until` and `snapshot` on their Instance: taken off it, as in `const { until } = instance`, they no longer work.
  - `History` is gone: a Runtime keeps none. Play entries with `Snapshot.replay`, and go to a Snapshot with `runtime.restore`.
  - Rename `Snapshot.instanceAt` to `Snapshot.at`. `Snapshot.handle` is gone; use `runtime.apply` on a Runtime in `mode: 'snapshot'`.
  - `self.changes` and `runtime.changes` are Effects of a `Queue`, not Streams: the value now, then each change, until the Scope closes. Take from it, or make a Stream with `Stream.unwrap(Effect.map(self.changes, Stream.fromQueue))`.
  - Histories and Snapshots saved before no longer load. The app starts from init.
  - `View.app`'s `useRuntime()` gives an `AppRuntime`: `runtime`, `seeking`, `seek`, `toHead`, `fork`, `startOver`, `reopen`, `start`, `stop`, `failure` and `subscribe`. `seek` and `fork` take a Snapshot.

  Routing and Start

  - Pages, Loaders, Render Modes and `tanstack()` are gone. Write the Routes as a URL tree with `Router.define` and `Route.at`, and every screen as a plain Actor. `Router.mount` joins each Route to its View.
  - `Start.app` takes what `Router.mount` gave, as `routed`. `Start.server`, the platforms and `nitro()` are gone.
  - No server draws a request. The build writes an App Shell and every static page with its Static Data, from `Start.static` in `static.server.ts`.
  - `start()` comes from `/react/start/vite`. Its `cloudflare()` draws pages in a CDN Worker when they are first asked for.
  - Make sure your modules load in Node, where the build draws the static pages.

  **Minor**

  - Draw with Preact, Lit or Snabbdom instead of React: `/preact`, `/lit` and `/snabbdom` each have views, `/routing`, `/start` and `/pwa`. An Actor and a Route file stay as they are. What each does its own way is in its page in `docs/`.
  - An Actor reads outside values as `data`, each entry a `DataEntry` with a `status`. `@kestack/replica-toolkit` gives reads of this kind.
  - An Operation can stream its answer as a `Queue`, name its failure, Send to its Instance, and wait `until` a test passes.
  - `self.send` says what became of a Message: `handled`, `ignored`, `queued` or `refused`. `self.until` works in Workers and Provides too.
  - `each` may give rows, with a `key` for each. `input` and `props` then get theirs as `row`, beside the parent's data.
  - `instance.child(slot, key)` reaches a keyed Child, and `instance.try(message)` says what a Message would do without sending it.
  - `actor.blueprint` and `Blueprint` describe what an Actor is and does, as plain data. `Path`, `Snapshot.changes` and `Snapshot.workers` read a running app.
  - `<Kabuki of={runtime | snapshot} view={AppView} />` draws a Runtime or a Snapshot.
  - `placesOf(instance)`, from `/app`, says where a React View drew an Instance, and brings it into sight. DevTools draws its box from it. It needs React 19.3.
  - A Message may have a `title` beside its `description`, such as "Start an app".
  - `/fake`: `Fake` and `FakeWorld` fake the services an app uses. `Story` writes moments of the app, played in a browser or a test.
  - `/pwa`, with `/pwa/worker`, `/pwa/vite` and `/pwa/fake`, is the headless PWA. It opens offline from the App Shell and keeps pages for later.
  - New types write an Actor's parts outside `build`: `InitOf`, `UpdatesOf`, `WorkersOf`, `OperationsOf`, `SelfOf`, `InstanceOf`, `DataOf` and `ViewPropsOf`.
  - `Command.make` takes plain fields for `args`, and an Operation with no required `args` is called without them.

  **Patch**

  - `story.route` in a routed app goes on into the Actor of a Route a Story moved to.
  - Playing a Story from its opening draws the app once, when it ends. `AppRuntime.reopen` takes `drawn: false`, and the new `draw` draws it then; `Reopens` needs `draw` too.
  - A Message goes straight to its Instance, and only that Instance's View draws again. Changing one item in a list of 500 drops from 247µs to about 9µs.
  - An Instance holds about a fifth of the memory it did, and making, changing and stopping long lists of Children takes half the time or less.
  - A View is drawn again only for the fields of its Instance it read.
  - An app that uses no Stream no longer ships Effect's `Stream`, `SubscriptionRef` and `PubSub`, about 8 KB gzipped.
  - What an Update Emits plays right after it, before any Message already waiting.
  - `Router.Link` and `useRouter` draw again only when what they show changes.
  - A Start app with its own Worker deploys again: `start()` builds the client first and leaves the Worker to the host's plugin, such as Alchemy's. A site with no Worker is no longer taken for one.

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
