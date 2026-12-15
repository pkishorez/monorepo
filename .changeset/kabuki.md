---
'@kestack/kabuki': patch
---

Kabuki is rebuilt around the live Actor tree. Each Instance holds its own data, routing and Start draw static pages and an App Shell, and three parts are new: `data` reads, Operations and Stories. Most apps need changes to upgrade.

**Breaking**

Imports

- Install Effect 4.1.5 or newer. The `effect` peer is `^4.1.5`.
- Import values from `@kestack/kabuki`, `/react`, `/routing` and `/start`, and types from the `/types` path of each.
- `/core/*`, `/react/view`, `/routing/*` (`page`, `router`, `capabilities`, `adapter`, `browser`, `tanstack`) and `/start/*` (`app`, `platform`, `client`, `server`, `cloudflare`, `nitro`) are gone.

Actors

- Rename `queries` to `operations`, and call them as `instance.operations.name(args)`. Answer them at the top of `build` only.
- Write `provides` as `{ capabilities: [Session], layer: (self) => Layer }`. Only the Capabilities named there reach descendants.
- Use each slot name once per Actor.
- Name an Instance by its `path`, not its `id`, such as `App/Inside:downloads/files[3]`.

Runtime

- Replace `Runtime.start` with `Runtime.make(actor, { input, snapshot, layer, running })`, or `Runtime.scoped` in Effect code.
- Send through `runtime.root` or `runtime.at(path)`.
- `History` is gone: a Runtime keeps none. Play entries with `Snapshot.replay`, and go to a Snapshot with `runtime.restore`.
- Rename `Snapshot.instanceAt` to `Snapshot.at`. `Snapshot.handle` is gone; use `runtime.apply` on a Runtime in `mode: 'snapshot'`.
- Histories and Snapshots saved before no longer load. The app starts from init.
- `View.app`'s `useRuntime()` gives an `AppRuntime`: `runtime`, `seeking`, `seek`, `toHead`, `fork`, `startOver`, `reopen`, `start`, `stop`, `failure` and `subscribe`. `seek` and `fork` take a Snapshot.

Routing and Start

- Pages, Loaders, Render Modes and `tanstack()` are gone. Write the Routes as a URL tree with `Router.define` and `Route.at`, and every screen as a plain Actor. `Router.mount` joins each Route to its View.
- `Start.app` takes what `Router.mount` gave, as `routed`. `Start.server`, the platforms and `nitro()` are gone.
- No server draws a request. The build writes an App Shell and every static page with its Static Data, from `Start.static` in `static.server.ts`.
- `start()` comes from `/start/vite`. Its `cloudflare()` draws pages in a CDN Worker when they are first asked for.
- Make sure your modules load in Node, where the build draws the static pages.

**Minor**

- An Actor reads outside values as `data`, each entry a `DataEntry` with a `status`. `@kestack/replica-toolkit` gives reads of this kind.
- An Operation can stream its answer, name its failure, Send to its Instance, and wait `until` a test passes.
- `self.send` says what became of a Message: `handled`, `ignored`, `queued` or `refused`. `self.until` works in Workers and Provides too.
- `instance.child(slot, key)` reaches a keyed Child, and `instance.try(message)` says what a Message would do without sending it.
- `actor.blueprint` and `Blueprint` describe what an Actor is and does, as plain data. `Path`, `Snapshot.changes` and `Snapshot.workers` read a running app.
- `<Kabuki of={runtime | snapshot} view={AppView} />` draws a Runtime or a Snapshot.
- `/fake`: `Fake` and `FakeWorld` fake the services an app uses. `Story` writes moments of the app, played in a browser or a test.
- `/pwa`, with `/pwa/worker`, `/pwa/vite` and `/pwa/fake`, is the headless PWA. It opens offline from the App Shell and keeps pages for later.
- New types write an Actor's parts outside `build`: `InitOf`, `UpdatesOf`, `WorkersOf`, `OperationsOf`, `SelfOf`, `InstanceOf`, `DataOf` and `ViewPropsOf`.
- `Command.make` takes plain fields for `args`, and an Operation with no required `args` is called without them.

**Patch**

- A Message goes straight to its Instance, and only that Instance's View draws again. Changing one item in a list of 500 drops from 247µs to about 9µs.
- What an Update Emits plays right after it, before any Message already waiting.
- `Router.Link` and `useRouter` draw again only when what they show changes.
- A Start app with its own Worker deploys again: `start()` builds the client first and leaves the Worker to the host's plugin, such as Alchemy's. A site with no Worker is no longer taken for one.
