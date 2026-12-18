---
'@kestack/kabuki': patch
---

Kabuki is rebuilt around the live Actor tree. Each Instance holds its own data, routing and Start draw static pages and an App Shell, and three parts are new: `data` reads, Operations and Stories. Most apps need changes to upgrade.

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
