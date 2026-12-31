# @kestack/kabuki

An app as one tree of Actors outside the view library: each Actor a small state machine driven by Messages, each live Instance holding its own data, Effect running the work, and a renderer, such as React's, only drawing it.

## Big picture

Kabuki is the Elm architecture, as [Foldkit](https://github.com/foldkit/foldkit)
builds it on Effect, organized as a tree of Actors and drawn by React, Lit
or Direct. Each Actor is a state machine and an actor at once: Messages are the only way it
changes, and its State decides which Children it Invokes, which Capabilities
it Provides to them and which Workers run. Leaving a State stops all of it.
Any fact in the Model can own a Worker too: an upload runs for as long as its
row says Uploading.
Children are written the way Workers are: always, `while` a test holds, or
one per key `each` names, so a list of items can be a list of Actors.
It is declarative, as React is: a parent says what should be, never what to
do. It controls its Children only by whether they exist and by their Props,
it hears from them only what they Emit, each turned into one of its own
Messages, and what it must control it owns, as React lifts state up.

Each live Instance holds its own Model, State, Props, data and Children. A
Message goes straight to its Instance, whose Update is a pure function; the
Instance writes what it gives, brings its own Children in line, and only its
View draws again. There is one mailbox, and a Message is handled before
`send` returns. Around that pure core, everything that touches
the outside world is Effect: each Instance's work lives in nested Scopes, and
only the work a Message changed is stopped or started. An Actor's own
code reaches only the Capabilities it Requires. What its Children need bubbles
up until an ancestor Provides it, and the app does not compile until its Layer
covers the rest.

Core is three folders: `actor`, `snapshot` and `runtime`. The Definition is
your code: what can exist. An Actor's Shape and its Build together are its
Definition, one tree linked by its Children, and its Blueprint is that tree
as plain data, for any tool to read. The Runtime runs it, one per app: a tree
of live Instances, each found by its Path, as in `App/Inside:downloads/files[3]`.
Stopped, the work stops and a Send is refused; started again, the work starts
from what the Instances hold and no past Command runs. A Snapshot is the app
as plain data, read from the Runtime only when asked, sharing every Instance
that did not change since the last one. A Runtime in `mode: 'snapshot'` runs
the same Instances with no work, so it draws a past Snapshot or a page on a
server, and `Snapshot.replay` plays a log of entries on one. Kabuki keeps no
History: the Runtime tells whoever subscribes the entries it played, and
DevTools' Recorder keeps them to Seek and Fork. A Snapshot is also what an app
is saved as and drawn from before it runs: on a server, at build time, and
across a hot reload. Why is
[ADR 0057](./docs/adr/0057-the-instance-is-the-truth-and-the-history-is-a-devtool.md).

Beside its Model, State and Props, an Actor may read what it does not own,
its `data`: each entry declared in its Shape, read by a Worker the Runtime
owns, and set as a Data entry in the log, so Replay needs no read. How
it works is in [docs/data.md](./docs/data.md). Data from a server that is
cached, shared and written to is read through `@kestack/replica-toolkit`.

Routing is a Part on top, in `@kestack/kabuki/routing`, that core never
imports and that draws nothing: React's half, with `Router.mount`, is
`@kestack/kabuki/react/routing`. The Routes are a plain URL tree, `Router.define({ … })` of
`Route.at(…)`, written apart from the Actors, so any Actor can import them
and name a Route by type. Every screen is a plain Actor, handed what it
shows as Props. `Router.mount(routes, tree)` joins them once, typed against
the Routes, and builds one Router Actor above the root: it holds the history,
every move and each Route's Static Data, so a move is one Message and a
screen is a Child coming and going. It routes in memory by default; the
browser's history is an Adapter, `Router.browser()`. How it fits together is
in [docs/routing.md](./docs/routing.md).

Start, in `@kestack/kabuki/react/start` and its Vite plugin, builds a routed app
into files: an App Shell, the Document with nothing drawn in it, and a static
page for every place `static.server.ts` lists, each with its Static Data
beside it, so any host that serves files serves it. No server draws a
request, and the build never runs a Runtime: a page is the Snapshot the app
starts from, drawn. The browser hydrates a static page, or draws the app
into the App Shell at its own URL, and does everything after. A site with
more pages than a build should draw has them drawn by a CDN Worker the
first time each is asked for. `start({ pwa })` makes the app a PWA, from
`@kestack/kabuki/pwa`, with its hooks at `@kestack/kabuki/react/pwa`: its Service Worker precaches the App Shell and
answers every navigation with it. How it works is in
[docs/start.md](./docs/start.md) and [docs/pwa.md](./docs/pwa.md).

Kabuki is five Parts, each its own subpath and each using only the Parts
below it: core, `@kestack/kabuki`, defines and runs Actors and knows no
view library; `@kestack/kabuki/react` draws them; `routing` gives them a place
in the URL; `start` builds a routed app; `pwa` makes it installable and
offline. An app takes as many as it needs, from the bottom up.

Each Part above core has two halves: what decides, which no view library
touches, and what draws, under the renderer's own path, such as
`@kestack/kabuki/react/routing`. An app chooses its renderer by what it
imports, so it carries no other. This page writes React; each of the others has
a page of its own: [Lit](./docs/lit.md) and [Direct](./docs/direct.md). Why is
[ADR 0061](./docs/adr/0061-a-renderer-is-a-folder-over-a-shared-half.md), and
how one is written is in [docs/renderers.md](./docs/renderers.md).

A path gives only the values an app is made of: `Actor`, `Blueprint`,
`Command`, `Path`, `Snapshot`, `Runtime` and `Stopped`; `Kabuki`, `View`,
`useChild`, `useChildren` and `useLive`; `Route`, `Router`, `Navigation`,
`Adapter` and `StaticData`; `Start`. Its types are apart, at its `/types`
path, for code that has to name one:
`import type { Entry } from '@kestack/kabuki/types'`. Start has more paths for
what runs on one side only: `/start/static`, and in React's half
`/react/start/vite` and `/react/start/server`. Why is [ADR 0047](./docs/adr/0047-values-and-types-have-separate-paths.md).

Beside the Parts, `@kestack/kabuki/fake` fakes the services an app uses,
in a browser, in plain Effect: nothing is kept, and it knows nothing of
DevTools or RPC. A Fake is one service: its state, as a Schema, the
controls a person or an agent may use on it, and its Layer over the state.
A FakeWorld is an app's Fakes together: one Layer, every Fake as it is now
as a Stream, and one way to run a control by name, as DevTools sends it.

A Flow is what a person does with the app, from opening it, played in full on
its Fakes: at once as a test, or at a speed for a person to watch. Its Steps
each start and end in a named Place, so one that can't happen can't be
written. They are in [docs/flows.md](./docs/flows.md). They replace
[Scenes and Moves](./docs/scenes.md), which stay until every app has moved
over.

One Actor's logic is tested apart, pure, with a Story, as Effect UI tests
a component's: its Updates run, and its Workers and Commands are reported
for by the test. Which test goes where, Stories, Flows and the contract
tests that prove each Fake, is in [docs/testing.md](./docs/testing.md).

What each part of Kabuki does, how they work together, and where a change
goes, is in [docs/story.md](./docs/story.md). Read the language in
[CONTEXT.md](./CONTEXT.md), the decisions in
[docs/adr/](./docs/adr/), how Replay and recording work in
[docs/replay.md](./docs/replay.md), an Actor's data in
[docs/data.md](./docs/data.md), the PWA in [docs/pwa.md](./docs/pwa.md). Why the code inside is as it is, is in
[docs/core.md](./docs/core.md), [docs/react.md](./docs/react.md) and the end of
each other page. A live demo, Opening an app, is at `/demos/opening-an-app` in the docs app: every concept in one story, drawn as the tree.

## Install

```sh
pnpm add @kestack/kabuki effect react
```

- `effect`: Schemas describe Inputs, Models, States and Messages, and every
  one is checked against its Schema as it is made; Workers, Commands and
  Capabilities are Effect values and Layers.
- `react`, for an app React draws: `@kestack/kabuki/react` draws the tree with React components.
- `react-dom`, for the same app: Start draws pages with `react-dom/server` at the build and hydrates them with `react-dom/client`.
- `vite`, optional: `@kestack/kabuki/react/start/vite` is a Vite plugin.
- `lit-html`, `@lit-labs/ssr` and `@lit-labs/ssr-client`, for an app [Lit](./docs/lit.md) draws.

## Exports

### `@kestack/kabuki`

| Export              | What it does                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Actor.define`      | Says what an Actor is, its Shape: its name, what it is about, Requires, Schemas, what it Emits, the Operations it answers, each with what it is asked with, answers or streams, and fails with, and its `data` entries, each a Schema and an `initial`; each Schema may be written as its fields or its cases. It runs nothing.                  |
| `shape.build`       | Says how a defined Actor behaves, at the top and under `states` in one block per State: its rules, Children, Workers and Provides, and at the top alone its answers to its Operations and how it reads each `data` entry, its `args` and `read`. The build is what runs and is drawn, and its `blueprint` is what it is and does, as plain data. |
| `Actor.child`       | Makes one Child in a level's `children`: its Actor, then always, `while` a test holds, or one per key `each` names, with what it is handed and what the parent hears; every function in it is typed by the level it is written in.                                                                                                               |
| `Blueprint.at`      | Finds the Blueprint at a place in the tree the root's Blueprint can grow, as `App/Inside:downloads/files`.                                                                                                                                                                                                                                       |
| `Blueprint.handles` | Lists the Messages an Actor has a rule for in a State, the top's then the State's own: what an Instance in that State takes.                                                                                                                                                                                                                     |
| `Command.make`      | Defines a Command from its name, the Schema of its args and the Effect it runs; an Update calls it with the args.                                                                                                                                                                                                                                |
| `Path.parse`        | Reads a Path into its root and its segments: the State, slot and key of each Child on the way.                                                                                                                                                                                                                                                   |
| `Path.parent`       | Gives the Path of an Instance's parent, or nothing for the root.                                                                                                                                                                                                                                                                                 |
| `Path.place`        | Gives an Instance's place in the root's Blueprint: its Path without keys.                                                                                                                                                                                                                                                                        |
| `Path.within`       | Says whether a Path is another one or below it.                                                                                                                                                                                                                                                                                                  |
| `Path.check`        | Turns text written by hand into a Path of the root's tree, if the root's Blueprint has a Child at every segment.                                                                                                                                                                                                                                 |
| `Snapshot.init`     | The app right after init, from the root's Input.                                                                                                                                                                                                                                                                                                 |
| `Snapshot.replay`   | The Snapshot after a list of entries, played in order from a start on a Runtime in `mode: 'snapshot'`: the same Instance code a live Runtime runs, with no work. An entry that no longer fits is warned of once and skipped.                                                                                                                     |
| `Snapshot.at`       | Finds the Instance at a Path in a Snapshot, with everything under it.                                                                                                                                                                                                                                                                            |
| `Snapshot.workers`  | The Workers the data asks for at an Instance, from the Snapshot and the root's Actor alone: each by its name, and its key for one of `each`, as a running Runtime runs them there.                                                                                                                                                               |
| `Snapshot.changes`  | What changed from one Snapshot to another, per Instance: each one added or removed, and each one kept whose State, Model, Props or wanted Workers differ.                                                                                                                                                                                        |
| `Snapshot.isMany`   | Tells the list of an `each` Child from one Instance in an Instance's Children.                                                                                                                                                                                                                                                                   |
| `Snapshot.save`     | The Snapshot as plain JSON, every value as its Actor's Schemas encode it.                                                                                                                                                                                                                                                                        |
| `Snapshot.load`     | A Snapshot saved before, read with the Actor's code as it is now; it throws, saying why, if it no longer fits.                                                                                                                                                                                                                                   |
| `Runtime.make`      | Makes the app's one Runtime of an Actor, from a `snapshot` or from the root's `input` and `props`, with the app's Layer. It runs from the moment it is made; with `running: false` it runs nothing until `start()`. With `mode: 'snapshot'` it needs no Layer, runs no work, and takes entries only through `apply`.                             |
| `Runtime.scoped`    | The same for Effect code: on its clock, and let go when its Scope closes.                                                                                                                                                                                                                                                                        |
| `runtime.snapshot`  | The app as data, now: read from the Instances when asked, sharing every Instance that did not change since the last read.                                                                                                                                                                                                                        |
| `runtime.running`   | Whether the Runtime runs: its Workers, Provides and Commands, and the Messages Sent to it.                                                                                                                                                                                                                                                       |
| `runtime.root`      | The root Instance, typed and live, for code outside the tree: reads any Instance's data, Children, by key with `child(slot, key)`, and Workers, asks its Operations, `try`s a Message to see what it would do, Sends to it and learns what became of the Message, and waits `until` its data passes a test.                                      |
| `runtime.at`        | The live Instance at a Path, the same one walking down from the root reaches; none if it is not in the tree now.                                                                                                                                                                                                                                 |
| `runtime.restore`   | Becomes a Snapshot handed in and carries Time on from its Time: all work stops, an Instance at the same Path is kept as the same object, and the work starts again if it was running. No Command runs.                                                                                                                                           |
| `runtime.setProps`  | Hands the root new Props, as a parent hands a Child new ones: its Children and Workers follow, and none of its rules runs. Live or in `mode: 'snapshot'`; never in the log.                                                                                                                                                                      |
| `runtime.apply`     | Plays one entry in `mode: 'snapshot'` alone, and says what came of it: handled, ignored or dropped, the Commands asked for and what was Emitted. No Command runs and no Emit is Sent.                                                                                                                                                            |
| `runtime.start`     | Runs again from its Snapshot: the Workers and Provides its data asks for start. No past Command runs again.                                                                                                                                                                                                                                      |
| `runtime.stop`      | Stops every Worker, Provide and Command, and Time with it; a Send is refused until it starts again.                                                                                                                                                                                                                                              |
| `runtime.subscribe` | Calls a listener, once the Messages Sent are all played, with the entries played since its last call, oldest first; and with none on every start, stop and restore. It returns how to stop.                                                                                                                                                      |
| `runtime.changes`   | An Effect of a Queue of the Snapshot: now, then whenever the app settles, until its Scope closes; a slow reader gets only the latest.                                                                                                                                                                                                            |
| `runtime.work`      | What the running app is doing now, never in a Snapshot: each live Instance's Workers and reads, waiting, running, finished or failed, its Commands still running and its Provides; the latest failures, kept after their Instance stops; and whether it is settled.                                                                              |
| `Stopped`           | What an Operation asked from outside the tree fails with once its Instance has stopped or while the Runtime is stopped, and what an `until` fails with once its Instance has stopped. A Send never throws it: it is refused.                                                                                                                     |

### `@kestack/kabuki/app`

| Export     | What it does                                                                                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `registry` | Every app drawn in the page, by its name, kept across hot reloads: `left` the Snapshot an app left, `app` and `apps` the ones mounted now, and `watch` to be told of each one mounted and let go, as DevTools does.                                                 |
| `placesOf` | Every Place an Instance is drawn at now, each its boxes in the surface's own unit and a way to bring it into sight: none when nothing draws it, or its renderer does not say. React says; how another renderer does is in [docs/renderers.md](./docs/renderers.md). |

### `@kestack/kabuki/react`

| Export         | What it does                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Kabuki`       | Draws a Runtime or a Snapshot with the root's View, `<Kabuki of={runtime} view={AppView} />`: a Runtime as it is now, what its Views Send going to it while it runs; a Snapshot, drawn through a Runtime in `mode: 'snapshot'`, what its Views Send dropped.                                                                                                                                                            |
| `View.make`    | Defines how one built Actor is drawn, one function for every State, as a React component that takes the Instance, and a `ref` and `style`, from its parent; the View carries its Actor as `.actor`.                                                                                                                                                                                                                     |
| `View.app`     | Turns the root's View, with the Layer that gives what the tree Requires, into one React component that makes and owns the app's one Runtime, made at the first mount, and `useRuntime` gives its `AppRuntime`: the Runtime and the Snapshot it Seeks. It draws any Snapshot, Forks to one, and stops and starts, always on the same Runtime. Drawn before it runs, on a server too, from a saved Snapshot if given one. |
| `View.lazy`    | A View of the Actor it is given first, whose code is loaded the first time it is drawn, or on `preload()`; a server waits for it before it sends, and tells the App's `onLazyView`.                                                                                                                                                                                                                                     |
| `View.preload` | Loads the lazy Views made with these ids, so a browser hydrating a page a server drew never waits on their code.                                                                                                                                                                                                                                                                                                        |
| `useChild`     | Reads one Child's Model, State and Props from its parent's View, to draw, or only what an optional selector picks; it can never Send.                                                                                                                                                                                                                                                                                   |
| `useChildren`  | Reads the Instances of an `each` Child the same way, in order; only the component that calls it re-renders, as they change or as what the selector picks does.                                                                                                                                                                                                                                                          |
| `useLive`      | Says whether the app is drawn as it is now, not at a past Snapshot, so an effect that touches the page around it, like its scroll, can stay still under Time Travel; always outside an app, never on a server.                                                                                                                                                                                                          |

### `@kestack/kabuki/routing`

| Export             | What it does                                                                                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Route.at`         | One Route definition: its path, relative to the one above it, the Schemas of its `params` and `query`, the Schema of its Static Data, its Metadata, its `children`.               |
| `Router.define`    | The app's Routes, the URL tree, with its `base`, the root's Metadata, `notFound` and `redirect`: a maker per Route, `read` and `path`, `dataOf`, `metadata`, `list` and `schema`. |
| `Router.NotLoaded` | The error a Route's `error` View is handed when its Static Data did not load.                                                                                                     |
| `Router.memory`    | The Adapter in memory, the default: no URL is read or written.                                                                                                                    |
| `Router.browser`   | The browser's history as the Adapter.                                                                                                                                             |
| `Router.push`      | A Command that moves to a Route as a new Entry; `replace`, `back`, `forward` and `preload` beside it.                                                                             |
| `Navigation`       | The Capability the Router Provides below it, which an Actor that moves the app Requires.                                                                                          |
| `Adapter`          | Where the URL lives, as a service: `Router.memory()` and `Router.browser()` give one.                                                                                             |
| `StaticData`       | Where the Router reads Static Data files from: `fetch` by default; give your own in a test or a Scene. `StaticDataError` is what it fails with.                                   |

### `@kestack/kabuki/react/routing`

The whole Router of an app React draws: everything `Router` has at
`@kestack/kabuki/routing`, with these.

| Export              | What it does                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Router.mount`      | Joins each Route to the View of its Actor, or a `layout`, with its `props` and `input` from the match, `pending` and `error`; gives the Router's View with `startAt` and `preload`. |
| `Router.Outlet`     | Where a View draws the Route under its own, with a `fallback` when there is none.                                                                                                   |
| `Router.Link`       | A plain `<a href>` to a Route that moves on a plain click, preloads on `intent`, `viewport` or never, and has `data-active` on the Route shown or above it.                         |
| `Router.useRouter`  | The Router from a component: the Route, `notFound`, `navigating`, `move`, `metadata`, `canGoBack`, `canGoForward`, and the moves; `useRouter<typeof routes>()` types it.            |
| `Router.useBlocker` | Stops a move, Back included, until the user says: `proceed` or `reset`.                                                                                                             |

### `@kestack/kabuki/react/start`

| Export             | What it does                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Start.app`        | The app in `src/app.tsx`: what `Router.mount` gave, what its Actors Require in the browser, checked against them, its `name`, `document`, `around`, `loading`, `attach`. |
| `Start.Head`       | Draws, in the Document's `<head>`, the charset and viewport, the page's Metadata, and the styles and preloads it needs.                                                  |
| `Start.Scripts`    | Draws, at the end of the Document's `<body>`, the page's Static Data and the entry script.                                                                               |
| `Start.Document`   | The plainest Document: `Start.Head` and `Start.Scripts` around `#root`.                                                                                                  |
| `Start.useRuntime` | The running app, for a devtool drawn in `around`; `null` at the build, while the page hydrates and once the app stops.                                                   |

### `@kestack/kabuki/start/static`

| Export           | What it does                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Start.static`   | In `src/static.server.ts`: each Route's Static Data as an Effect, the `paths` of each Route with params drawn at the build, `prerender: false`, and the `layer` they Require. |
| `Start.notFound` | What a Static Data Effect fails with when nothing is at its path: that page is a 404.                                                                                         |

### `@kestack/kabuki/react/start/server`

| Export         | What it does                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| `makeRenderer` | Draws a page or the App Shell for a URL: what the build and the CDN Worker run; an app calls it only in a test. |
| `serveCdn`     | The CDN Worker: what `virtual:kabuki/start/cdn` default-exports; an app never calls it.                         |

### `@kestack/kabuki/react/start/vite`

| Export       | What it does                                                                                                                                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`      | The Vite plugin: finds `src/app` and `src/static.server`, answers every page with the App Shell under `vite dev`, and at the build writes the App Shell, the static pages and their Static Data, the Pages manifest, `sitemap.xml`, `robots.txt`, `_headers` and, with `pwa`, the PWA. |
| `cloudflare` | Pages drawn by the CDN Worker on Cloudflare, not the build: `start({ cdn: cloudflare() })`, with where a revalidate is posted and the env vars of its secret, zone and purge token.                                                                                                    |

### `@kestack/kabuki/pwa`

The headless PWA: `updateToNewest`, `claimUpdate`, `clearRuntimeCache`,
`DisplayMode`, `Install`, `isIosSafari`, `Online`, `StoragePersistence`,
`pwaHead`, `pwaIncluded`, `pwaName`,
`pwaVersion`, `splashHead`, `splashScreens`, `PagesManifest`, and `Pwa`, the
pages kept for offline. `@kestack/kabuki/pwa/worker` is `runServiceWorker`
for a Service Worker entry of your own, `@kestack/kabuki/pwa/vite` the Vite
half `start` uses, and `@kestack/kabuki/pwa/fake` a new build, faked. See
[docs/pwa.md](./docs/pwa.md).

### `@kestack/kabuki/react/pwa`

The PWA as React reads it: `PwaProvider`, `usePwa`, `useDisplayMode`,
`useInstall`, `useOnline`, `useStoragePersistence` and `PwaHead`.

### `@kestack/kabuki/direct/html`

[Direct](./docs/direct.md) draws in the browser using the DOM. It needs no extra peer dependency. The shorter `/direct` and `/direct/routing` paths remain aliases.

| Export                      | What it does                                                      |
| --------------------------- | ----------------------------------------------------------------- |
| `Html.make`                 | Describes an Actor’s HTML or SVG, optionally by State.            |
| `Html.app`                  | Makes a mountable app with a shared Runtime.                      |
| `Html.mount`                | Draws a View or app and returns its Runtime and unmount function. |
| `View`                      | Alias for `Html`.                                                 |
| `Kabuki`                    | Draws an existing Runtime or Snapshot with a View.                |
| `html`                      | Builds static content such as a pending Route.                    |
| `isLive`                    | Tells whether the View is live.                                   |
| `readChild`, `readChildren` | Follow selected data of one or more Children.                     |

### `@kestack/kabuki/direct/html/routing`

| Export                                                                                                                                                     | What it does                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `Router.define`, `Router.NotLoaded`, `Router.memory`, `Router.browser`, `Router.push`, `Router.replace`, `Router.back`, `Router.forward`, `Router.preload` | Use the shared Router API described above.       |
| `Router.mount`                                                                                                                                             | Connects the Routes to Direct Views and layouts. |
| `Router.link`                                                                                                                                              | Draws a link that navigates within the app.      |
| `Router.outlet`                                                                                                                                            | Draws the matched Child Route.                   |
| `Router.state`                                                                                                                                             | Reads the current navigation state.              |
| `Router.blocker`                                                                                                                                           | Lets a View confirm a move before leaving.       |

### `@kestack/kabuki/lit`

Lit has the same paths as `/react`, including `/routing`, `/start`, `/start/server`, `/start/vite` and `/pwa`. Lit uses functions in place of React components and hooks.

| React                                                   | Lit                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| `useChild`, `useChildren`, `useLive`                    | `readChild`, `readChildren`, `isLive`                      |
| `<App />`                                               | `App()`, drawn by lit's `render`                           |
| `App.useRuntime()`                                      | `App.runtime`                                              |
| `<Router.Outlet fallback>`                              | `Router.outlet(self, fallback)`                            |
| `<Router.Link to>`                                      | `href=${Router.link(self, { to })}`                        |
| `Router.useRouter()`                                    | `Router.state(self)`                                       |
| `Router.useBlocker(when)`                               | `Router.blocker(self, when, draw)`                         |
| `Start.Head`, `Start.Scripts`, `Start.Document`         | `Start.head`, `Start.scripts`, `Start.document`            |
| `PwaProvider`, `PwaHead`                                | `pwaProvider`, `pwaHeadHtml`                               |
| `usePwa`, `useOnline`                                   | `readPwa`, `isOnline`                                      |
| `useInstall`, `useDisplayMode`, `useStoragePersistence` | `readInstall`, `readDisplayMode`, `readStoragePersistence` |

### `@kestack/kabuki/fake`

| Export                               | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Fake.make`                          | Says what a Fake is: its name, the Schema of its state and where it starts, its controls, and its Layer, the service the app uses, built over the state as a `SubscriptionRef`. It holds no state itself.                                                                                                                                                                                                                                         |
| `Fake.control`                       | Makes one control from the Schema of the state it changes, which types it, the Schema of its payload, and what it does to the state, failing with a reason a person can read.                                                                                                                                                                                                                                                                     |
| `Fake.until`                         | Waits, in a Fake's Layer, until its state holds, and gives that state: a reply held back until a control lets it go, or a tunnel open until a control drops it.                                                                                                                                                                                                                                                                                   |
| `fake.do`, `fake.now`                | A step for each control of a Fake, `signIn.do.SignInAs(ada)`, its payload typed; and its state, read from the world a Scene or a Move is given.                                                                                                                                                                                                                                                                                                   |
| `FakeWorld.make`                     | Puts an app's Fakes together, each name once, with where some `start` in place of their `initial`, its Machines under `machines`, the app's openings under `scenes`, and its Moves under `moves`; it throws on a name given twice, two sibling Scenes of one id, an opening not made with `scene.opens`, one made with it below the top, or a `scene.isolated` anywhere but the top of a Child's list.                                            |
| `FakeWorld.Playing`                  | A `Context.Reference`, `false` unless the world is built to play a Scene: a Fake that remembers its state across page loads loads none of it while it is `true`.                                                                                                                                                                                                                                                                                  |
| `world.layer`                        | Every Fake's service merged: built, it starts each Fake's state in its Scope, and its Scope closed, that world ends. Built again, the latest build still open is the one `fakes` and `control` follow.                                                                                                                                                                                                                                            |
| `world.machine`                      | One Machine's Fakes' services, by its name, over the build of `world.layer` that is open: given to a program that runs on that Machine, such as one Computer's Launcher. Its Fakes are named `<machine>.<fake>` in `fakes` and `control`.                                                                                                                                                                                                         |
| `world.fakes`                        | Every Fake as it is now, as a Stream, and again after any change: its name, the Schema of its state, its state and its controls, each with the Schema of its payload; empty while no build is open.                                                                                                                                                                                                                                               |
| `world.control`                      | Runs one control by its Fake's name and its own, its payload decoded by its Schema: it ends `'done'`, or fails with why not, a Fake or control not found, a payload refused, no world started, or the control's own reason.                                                                                                                                                                                                                       |
| `world.flows`                        | The Flows `FakeWorld.make` was given under `flows`, by the ids of their groups.                                                                                                                                                                                                                                                                                                                                                                   |
| `Flow.place`                         | Names where the app is: `Flow.place(Actor, name, is)`. Its `step(name, { do, to, see, check, needs, unless, gives, ends })` is one interaction that starts there.                                                                                                                                                                                                                                                                                 |
| `Flow.opens`                         | Starts a Path: `Flow.opens(name, { at, url, do, see, gives })`. Its `next(step)` gives a longer one, and refuses a Step that cannot follow.                                                                                                                                                                                                                                                                                                       |
| `Flow.make`, `Flow.group`            | A Path with a name; and several of them, or of groups, with a name and what they are about.                                                                                                                                                                                                                                                                                                                                                       |
| `Flow.list`                          | Every Flow, opening and Step a world holds, as plain data; it throws when two that differ share an id. `Flow.under` gives the ids in a group.                                                                                                                                                                                                                                                                                                     |
| `Flow.following`, `Flow.pathThrough` | What may come next after some ids, and the Path they make.                                                                                                                                                                                                                                                                                                                                                                                        |
| `Flow.play`                          | Plays a Path on a Stage, `instant` or at a `speed`, tells where it is with `onProgress`, and gives its Report.                                                                                                                                                                                                                                                                                                                                    |
| `Act`                                | What a Step does: `click`, `hold`, `type`, `wait`, `waitFor`, and `on` for a Machine's Fake.                                                                                                                                                                                                                                                                                                                                                      |
| `world.scenes`                       | The app's openings, the root Actor's Scenes, as `FakeWorld.make` was given them under `scenes`; the isolated Scenes are reached from them through `scene.child`.                                                                                                                                                                                                                                                                                  |
| `world.moves`                        | The Moves `FakeWorld.make` was given under `moves`.                                                                                                                                                                                                                                                                                                                                                                                               |
| `Scene.for`                          | Takes a built Actor, and `{ view }`, its View for a browser to draw it alone, and gives `scene(name, { steps, expect, see, emitted, next })`, typed by it, its `expect` reading the world beside the Instance, with `scene.opens` for an opening, `scene.isolated` for the Actor mounted alone, the steps `scene.send` and `scene.props`, and `scene.child` and `scene.route` beside it.                                                          |
| `Locator`                            | Finds something on the screen as a person does, for view steps and `see`: `Locator.role(role, { name })`, `Locator.label(text)`, `Locator.text(text)`, and the checks `.disabled()`, `.absent()`, `.hasText(text)`, `.hasValue(value)`.                                                                                                                                                                                                           |
| `Step`                               | What Scenes and Moves are made of: `Step.click(locator)`, `Step.type(locator, text)`, `Step.control(fake, control, payload)`, `Step.on(machine, step)` for a Machine's Fake and, in a Move, `Step.gap(seconds)`.                                                                                                                                                                                                                                  |
| `Move.make`                          | One thing that may happen now: its name, its steps in order and, if given, what it is `about`.                                                                                                                                                                                                                                                                                                                                                    |
| `Move.for`                           | Takes a built Actor and a pure function of its live Instance and the world, giving the Moves possible now.                                                                                                                                                                                                                                                                                                                                        |
| `Move.possible`                      | Every Move a Runtime can play now, each with its id, name, `about`, Actor and steps.                                                                                                                                                                                                                                                                                                                                                              |
| `Move.play`                          | Plays a Move's steps on the app as it is, each once what it needs is there. `speed` stretches its gaps: 1 as written, 0 none.                                                                                                                                                                                                                                                                                                                     |
| `Move.label`                         | One step in a few words, for a person.                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Scene.list`                         | Every Scene a world holds, the app's from its openings first, then each isolated one, depth first, with its id, name, depth, parent, Actor and kind, `app` or `isolated`; it throws when two siblings share an id.                                                                                                                                                                                                                                |
| `Scene.details`                      | Every Scene as `Scene.list` gives it, with its `about`, its steps, whether it has an `expect`, a `see` or an `emitted`, and how many Scenes follow it: what a person picking one reads.                                                                                                                                                                                                                                                           |
| `Scene.play`                         | Plays the path to one Scene on a Stage and gives its Report: the app opened on a new build of the world, or, for an isolated Scene, its Actor mounted alone, the first Scene's controls run before it starts, then each step once the app is settled, each Scene's `expect`, `see` and `emitted` checked once the app has settled and then on each later Snapshot, each change to a Fake's state and each change on the screen, within a timeout. |
| `Scene.headless`                     | A Stage for tests, with no browser, from the root Actor or what a routed app's `Router.mount` gives, at a `url`: each opening builds the world anew in a Scope of its own and makes a new Runtime of the app on it, or of an Actor alone. Given a `screen`, an element and how to draw a Runtime into it, view steps and `see` run on it, in jsdom say.                                                                                           |
| `Scene.stage`                        | The Stage of an app in a browser, from its `AppRuntime` and its FakeWorld: each opening reopens the app on a new build of the world, its Attachments still attached; its screen is the page. An isolated Scene's Actor is opened alone in place of the app, drawn with the View `Scene.for(Actor, { view })` was given.                                                                                                                           |
| `Story.make`                         | Mounts one Actor as its parent would, with its Input and Props, and gives a cursor whose steps run its Updates, its Workers and Commands reported for by the test; a scoped Effect whose end check fails on an Emit or a Command left unacknowledged.                                                                                                                                                                                             |
| `Story.start`                        | The same cursor, with no end check.                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Story.check`                        | Runs random Stories of one Actor and dies with the first that breaks an `invariant` or `transition`, shrunk and written as Story steps, with a token to replay it.                                                                                                                                                                                                                                                                                |
| `Story.explore`                      | Tries every Story of one Actor up to a depth, breadth first, and throws a shortest one that fails; else says how many states it reached and whether it is `closed`, no Story of any length reaching a new one.                                                                                                                                                                                                                                    |

### Types

Each Part's types are at its own `/types` path, in types only, for code that
has to name one; the paths above give values alone.

The ones ending in `Of` take an Actor's Shape, `typeof FolderViewerShape`,
and type a part written outside its `build`: `InitOf`, `UpdatesOf`,
`WorkersOf` and `SelfOf` (for one State's block when named), `OperationsOf`
(its answers to its Operations, for the top of `build`, written
`{ … } satisfies OperationsOf<typeof FolderViewerShape>` so each answer keeps
the failure it is written with), `InstanceOf`
(what an Instance of it holds, its Model, State, Props and data, each data
entry a `DataEntry`, in one State when named), and
`ViewPropsOf`, what its View draws from, without its Children.

| Path                                  | Types                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@kestack/kabuki/types`               | `InitOf`, `UpdatesOf`, `WorkersOf`, `OperationsOf`, `SelfOf`, `InstanceOf`, `Held`, `DataEntry`, `Self`, `Single`, `ActorType`, `AnyActor`, `DefinedOf`, `BlueprintLevel`, `BlueprintRead`, `Asked`, `Emitted`, `Entry`, `MessageEntry`, `DataSetEntry`, `From`, `Instance`, `Kept`, `Change`, `SavedSnapshot`, `Tried`, `Played`, `WantedWorker`, `LiveInstance`, `Mode`, `Needs`, `RuntimeOptions`, `Sent`, `WorkerStatus`, `ReadStatus`                                                                                                                                                                   |
| `@kestack/kabuki/app/types`           | `AppRuntime`, `AppSetup`, `ReopenOptions`, `Attachment`, `Failure`, `Left`, `Watcher`, `Box`, `Place`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@kestack/kabuki/react/types`         | `ViewPropsOf`, `ViewProps`, `ViewOf`, `Handle`, `ChildData`, `Root`, `AppProps`, `KabukiProps`, `LazyView`, `Drawing`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@kestack/kabuki/routing/types`       | `RouteDefinition`, `RouteOptions`, `RouterOptions`, `Routes`, `RouteOf`, `RouteInfo`, `Read`, `Makers`, `Metadata`, `MetadataAt`, `ParamNames`, `ParamSchema`, `DataOf`, `DataFile`, `RouteEncoded`, `Match`, `ErrorProps`, `RouterState`, `RouterOf`, `RouterMessage`, `RouterInput`, `RouterModel`, `RouteNode`, `NodeData`, `Entry`, `Move`, `MoveKind`, `MoveOptions`, `Blocker`, `Destination`, `Loaded`, `AdapterShape`, `StaticDataShape`, `LinkOptions`, `MountedRoutes`                                                                                                                             |
| `@kestack/kabuki/react/routing/types` | `LinkProps`, `Routed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@kestack/kabuki/start/types`         | `NeedsOf`, `AnyRouted`, `Assets`, `ClientAssets`, `Booted`, `DrawnPage`, `StartOptions`, `StaticOptions`, `StaticRoute`, `StaticRoutes`, `Statics`, `ParamsAt`, `NotFound`, `Rendered`, `Renderer`, `Listed`, `CdnOptions`, `CdnEnv`, `CdnWorker`, `Fetcher`, `PageCache`                                                                                                                                                                                                                                                                                                                                    |
| `@kestack/kabuki/react/start/types`   | `StartApp`, `AppOptions`, `DocumentProps`, `ReactRouted`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@kestack/kabuki/pwa/types`           | every option and result type of the PWA                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@kestack/kabuki/fake/types`          | `Control`, `FakeNow`, `StartOf`, `StateOf`, `OutOf`, `ErrorOf`, `NeedsOf`, `Scene`, `Opening`, `SceneOf`, `SceneOptions`, `SceneSend`, `SceneChild`, `SceneRoute`, `Step`, `SendStep`, `ControlStep`, `ChildScenes`, `Place`, `ListedScene`, `Stage`, `Reopens`, `AppRoot`, `HeadlessOptions`, `Report`, `ReportScene`, `ReportStep`, `ReportFailure`, `Act`, `WaitStep`, `WaitForStep`, `Facts`, `Flow`, `Flows`, `Group`, `FlowPath`, `FlowPlace`, `FlowStep`, `FlowStage`, `FlowReport`, `PlayedStep`, `Progress`, `Speed`, `Follows`, `Listed`, `ListedFlow`, `ListedOpening`, `ListedStep`, `ListedAct` |

The browser's entry is a virtual module the plugin writes,
`virtual:kabuki/start/client`; an app never imports it.

## Usage

### A gate whose States decide what exists

This root signs a user in. While `Anonymous` it Invokes `login`, which Emits
`SignedIn` once the form is sent; while `Authenticated` it Provides `Session`
and Invokes `todos`.

```ts
export const Login = Actor.define('Login', {
  model: { name: Schema.String },
  message: { Typed: { name: Schema.String }, Submitted: {} },
  emits: { SignedIn: { user: Schema.String } },
});

export const LoginLive = Login.build({
  init: () => ({ model: { name: '' } }),
  on: {
    Typed: ({ name }) => ({ model: { name } }),
    Submitted: (_, { model }) => ({
      emit: { _tag: 'SignedIn', user: model.name },
    }),
  },
});

export const Auth = Actor.define('Auth', {
  requires: [Server],
  state: {
    Checking: {},
    Anonymous: {},
    Authenticated: { user: Schema.String },
  },
  message: {
    CheckedSession: { user: Schema.optional(Schema.String) },
    LoggedIn: { user: Schema.String },
    LoggedOut: {},
  },
});

export const AuthLive = Auth.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  states: {
    Checking: {
      workers: {
        check: {
          run: (self) =>
            Effect.gen(function* () {
              const user = yield* (yield* Server).checkSession;
              yield* self.send({ _tag: 'CheckedSession', user });
            }),
        },
      },
      on: {
        CheckedSession: ({ user }) => ({
          state: user ? { _tag: 'Authenticated', user } : { _tag: 'Anonymous' },
        }),
      },
    },
    Anonymous: {
      children: {
        login: Actor.child(LoginLive, {
          emits: { SignedIn: ({ user }) => ({ _tag: 'LoggedIn', user }) },
        }),
      },
      on: {
        LoggedIn: ({ user }) => ({ state: { _tag: 'Authenticated', user } }),
      },
    },
    Authenticated: {
      children: { todos: Actor.child(TodosLive) },
      provides: {
        capabilities: [Session],
        layer: (self) =>
          Layer.succeed(Session, {
            user: self.get.pipe(Effect.map(({ state }) => state.user)),
            logOut: self.send({ _tag: 'LoggedOut' }),
          }),
      },
      on: { LoggedOut: () => ({ state: { _tag: 'Anonymous' } }) },
    },
  },
});
```

- `Actor.define` takes only the name, a `description` of what the Actor is about, the Requires, the Schemas and what the Actor Emits, which fix every type, and imports nothing but other Shapes. The description is in its Blueprint. A struct is written as its fields, a tagged union as its cases by tag, each its fields or a `Schema.Struct` of them; a whole Schema works too. A case written as a struct is tagged with its key and keeps its annotations and checks, so a Message is described with Schema's own `description` annotation: `Toggled: Schema.Struct({ id: Schema.String }).annotate({ description: 'Mark one to-do done or not done' })`. Give it a `title` beside it, a few words such as `Tick a to-do`, for the button DevTools draws. Describe each Message a person sends through the View, and no other: DevTools' MCP tools list an agent only the described Messages, and count the rest, sent by Workers, Commands and Children, as internal. The Model is always a struct. The Shape's own `build` is checked against them: an Update that returns a State the Schema does not have, or a `state.user` read where there is none, does not compile. The Shape is `Auth`, the build `AuthLive`, side by side in one file; together they are the Actor's Definition.
- A build has two Levels. What is written at the top holds for as long as the Instance lives; what is written under `states`, in a State's block, holds while that State lasts. Each Level can hold `provides`, `children`, `on` and `workers`; the top alone holds `operations` and `data`.
- An Update gives only the fields of the Model that change; the rest stay as they are, and a Model whose fields all stay the same is the same object. An Update that returns a different `_tag` is a Transition: the old State's Children, Workers and Capabilities stop, the new State's start. A Child written at the top lasts through it.
- A level's `children` names each Child, made with `Actor.child`: `Actor.child(LoginLive, { … })`, the Actor, then when it exists, what it is handed and what the parent hears. `Actor.child` is typed by the level it is written in, its State narrowed in a State's block, so every function in it is checked against the parent's data and the Child's Actor. A Child that needs no Input and no Props is `Actor.child(TodosLive)`.
- What a Child tells its parent it Emits: its Update returns `emit`, checked against its `emits` Schema, and the slot's `emits` turns each into one of the parent's Messages, Sent to the parent right after. That Message is in the log as its own entry, Sent by the Child. An event the slot does not turn is not heard, so a Child fits any parent. Use Emits between a parent and its Child, and a Capability for what any Actor further down may need.
- A Worker is a named, scoped Effect given `self`: `send` to its own Instance, which says what became of the Message as an Operation's does, `get` and `changes` for its current data, `until` to wait for what it holds to pass a test, and `now` for the app's Time. A Provide's Layer is given the same `self`. `until` waits as long as the work does: bound it with `Effect.timeout` or `Effect.timeoutOption`, which run on the Runtime's clock. Written in the `Checking` block, `check` runs while that State lasts.
- Provides names the Capabilities a Level gives, `capabilities: [Session]`, beside the one Layer that builds exactly those: one named and not built, or built and not named, does not compile. Only the ones named reach the Children, so the Blueprint knows them with nothing running. The Layer is built each time its Level starts. A Capability that reads the Model reads it through `self`, so it never goes stale. It cancels out what the Children below it need; a need nothing cancels bubbles up to the app's Layer.
- Requires caps the Actor's own code: a Worker, Command or Provide that reaches for anything else does not compile. Update and init never see Capabilities.
- An Operation is a request code outside the tree makes of an Instance, and its response: the Actor's contract with the world outside it. `define` declares it, with what it is asked with, what it answers, one `result` or a `stream` of values, and, if named, its `error`: `operations: { rename: { args: { title: Schema.String }, result: Schema.String, error: Refused } }`. `build` answers it with an Effect: `operations: { rename: (self, { title }) => Effect }`. One that streams gives a Queue of its values, from `Stream.toQueue` when it has a Stream, and its asker gets a Queue too: take from it, or read it as a Stream with `Stream.unwrap(Effect.map(doc.operations.titles(), Stream.fromQueue))`. It ends with `Cause.Done`, or with its failure, and what it uses is let go when it ends, its Instance stops, or its asker's Scope closes. Its `self` reads the Instance and the Actor's Requires, `send`s it Messages and learns what became of each, and waits `until` what it holds passes a test; the log keeps each Message as Sent by the Operation, never its answer. Its args, answer, stream values and failure are checked against their Schemas, and an Operation answered but not declared does not compile. It is answered at the top of `build` alone, never in a State's block, so the live Instance has it in every State. Asked of an Instance that has stopped, or while the Runtime is stopped, and when its Instance stops while it answers, it fails with `Stopped`, from `@kestack/kabuki`.
- Outside code reaches the root Instance with `runtime.root`, typed and live, and any other by walking down its `children`, or straight with `runtime.at(path)`. A typed Instance repeats its State's tag as `_tag`, and checking it narrows `state` and `children`, so a Child a State holds is read after that check: `if (auth._tag === 'Authenticated') auth.children.todos`.
- Outside code tells an Instance with `send`, which says what became of the Message: `handled`, `ignored` with no rule for it in that State, `queued` behind one being handled, or `refused`, with the Instance gone, the Runtime stopped or the Message not matching its Schema. It waits on one with `until`, `yield* session.until((s) => s._tag === 'Running')`, which answers with the Instance narrowed as the test narrows it, from data the Snapshot holds, or fails with `Stopped`. Work that Sends and then waits is an Operation, so the caller asks once.
- `instance.child(slot, key)` is the Child of an `each` slot with that key, the one `children[slot]` holds under it, typed by the slot's Actor; none when the slot is not in the current State or no Child has the key. It is how code outside the tree, such as an RPC handler on a server running the Runtime, asks one keyed Instance an Operation:

  ```ts
  const chat = runtime.root.child('chats', chatId);
  if (!chat) return yield * new ChatNotFound({ chatId });
  const index =
    yield * chat.operations.prompt({ text }).pipe(Effect.timeout('30 seconds'));
  ```

  The Operation `send`s and waits `until` inside the Chat, so the handler writes nothing itself. If the Chat stops meanwhile the Operation fails with `Stopped`. Do not route through an Operation on the parent: an Operation's `self` holds its own Instance, not its Children.

- Outside code asks what a Message would do with `try`, before Sending it or instead: it is worked out on the Instance with nothing written, so nothing is Sent, nothing runs and the app does not move. It answers `InstanceNotFound` once the Instance is gone; `Refused`, with the `reason`, when the Message does not match its Schema or its Update gives what its Schemas refuse; `Unhandled` with no rule for it in this State, with the States that have one in `handledIn`; `NoChange` when the rule changes nothing, asks for nothing and Emits nothing; or `Changes`: the `snapshot` after it, the `model` fields that change, the `commands` asked for, as `{ name, args }`, and the `emits` the Update gave.

### A list of Actors, a Command, and a Worker per key

```ts
const save = Command.make('save', {
  args: Schema.Struct({ id: Schema.String }),
  run: () =>
    Effect.sleep('1 second').pipe(Effect.as({ _tag: 'Saved' as const })),
});

const List = Actor.define('List', {
  model: {
    ids: Schema.Array(Schema.String),
    uploading: Schema.Array(Schema.String),
    next: Schema.Number,
  },
  message: {
    Added: {},
    Removed: { id: Schema.String },
    Saved: {},
    Uploaded: { id: Schema.String },
  },
});

const ListLive = List.build({
  init: () => ({ model: { ids: [], uploading: [], next: 0 } }),
  children: {
    rows: Actor.child(RowLive, {
      each: ({ model }) => model.ids,
      input: (_, id) => ({ text: `#${id}` }),
      props: ({ model }, id) => ({ uploading: model.uploading.includes(id) }),
      emits: { Remove: (_, id) => ({ _tag: 'Removed', id }) },
    }),
  },
  on: {
    Added: (_, { model }) => {
      const id = `${model.next}`;
      return {
        model: {
          ids: [...model.ids, id],
          uploading: [...model.uploading, id],
          next: model.next + 1,
        },
        command: save({ id }),
      };
    },
    Removed: ({ id }, { model }) => ({
      model: {
        ids: model.ids.filter((kept) => kept !== id),
        uploading: model.uploading.filter((kept) => kept !== id),
      },
    }),
    Saved: () => ({}),
    Uploaded: ({ id }, { model }) => ({
      model: { uploading: model.uploading.filter((k) => k !== id) },
    }),
  },
  workers: {
    upload: {
      each: ({ model }) => model.uploading,
      run: (self, id) =>
        Effect.sleep('3 seconds').pipe(
          Effect.andThen(self.send({ _tag: 'Uploaded', id })),
        ),
    },
  },
});
```

- A Child is made as a Worker is written: `Actor.child` takes its Actor, then always, `while` a test is true, or `each` key a function names, one Instance per key. Its `input`, `props` and `emits` are worked out from the parent's data and the Child's key, `''` unless it is one of `each`, so the List knows which Row Emitted `Remove`. After every Update, a new key Invokes a Row, a key gone stops it, and a key kept keeps its Instance. From then on the Row owns its data. A Child written with `while` stops when its test turns false and comes back as a fresh Instance.
- `each` may give the records themselves, with a `key` for each; `input` and `props` then find theirs as `row`, beside the parent's data, with nothing to look up. `props` is still worked out for every row after every Update, so it may read the rest of the Model too:

  ```ts
  rows: Actor.child(RowLive, {
    each: ({ model }) => model.rows,
    key: (row) => row.id,
    input: ({ row }) => ({ text: row.text }),
    props: ({ model, row }) => ({ selected: row.id === model.picked }),
  }),
  ```

- Props are what the parent says now, worked out again after each of its Updates: the Row declares them with `props` beside `input`, and its Update, its Workers' Conditions and its View read them. It never writes them, and a change runs none of its rules. Props equal to the last ones keep the Instance; new ones are not in the log, since Replay works them out again from the parent.
- Paths are deterministic: `List/rows[0]` is the `rows` Child keyed `0`, and a Child written in a State says so, as `Auth/Anonymous:login`. A key Invoked again has the same Path, but the old Instance object is stopped, so a Message Sent to it is dropped. A Path taken from a Snapshot knows its Actor, so only that Actor's Messages can be Sent to it.
- A Command is an errand, made once with `Command.make`: a name, the Schema of its args and the Effect it runs from them, ending with at most one Message. The Update asks for it with its args, `save({ id })`, which is plain data a test can compare; the args are checked when it runs. Nothing stops it but its Instance stopping, and there is no cancel. An Update may return a list of Commands; they run concurrently.
- A Worker runs for exactly as long as its Condition holds, read from the Model, State and Props whenever they change: where it is written, at the top or in a State, and within that always, `while` a test is true, or `each` key a function names, one Worker per key. Removing an id from `uploading` interrupts that upload and runs its finalizers; a finished upload Sends `Uploaded`, whose Update takes its key away. Stopping work is changing the Model.
- The Worker does the work and the Model keeps the story: every step the user could notice is a Message. A Worker must be able to start from the Model alone, because a Runtime made from a saved Snapshot, a Fork to an earlier entry, or a start after a stop starts every Worker whose Condition holds, and no Command runs again. A Worker that waits until a Time in the Model sleeps for `that - now`, so it waits only what is left. A finalizer never Sends.
- Time (`at`, `self.now`) is the app's stopwatch: 0 at init, carried on from the Snapshot's Time when a Runtime is made from one or restores one, counting while it runs, and standing still while it is stopped. Use it for how long things take inside the app, such as an animation or a countdown. For a moment in the real world, a session that expires or a reminder at nine, send a real date in the Message and have the Worker wait on the real clock, so it holds across a reload, a Fork or a server starting over.

### Drawing it with React

```tsx
export const AuthView = View.make(AuthLive, ({ _tag, state, children }) => {
  switch (_tag) {
    case 'Checking':
      return <Spinner />;
    case 'Anonymous':
      return <LoginView instance={children.login} />;
    case 'Authenticated':
      return (
        <>
          <p>Signed in as {state.user}</p>
          <TodosView instance={children.todos} />
        </>
      );
  }
});

const RowView = View.make(RowLive, ({ model, props, root }) => (
  <li {...root} data-uploading={props.uploading}>
    {model.text}
  </li>
));
const MotionRow = motion.create(RowView);

const ListView = View.make(ListLive, ({ children }) => (
  <ul>
    {children.rows.map((row) => (
      <RowView key={row.path} instance={row} />
    ))}
  </ul>
));

const DemoApp = View.app(AuthView, { layer: ServerLive });
```

- One function draws every State. It gets `_tag`, `path`, `model`, `state`, `props`, `children` (Handles: one for a Child that is always there, one or `undefined` for a `while` Child, a list for an `each` Child, each with its `path` and its `key`), `send` and `root`; a `switch` on `_tag` narrows `state` and `children`. The DOM stays across a Transition. It never sees Capabilities, so it draws a past Snapshot exactly like the live app.
- A Child is placed with `<RowView instance={handle} />`, keyed in a list by its `path`. A parent View hands it only where to draw; data from the parent is the Row's Props, which the parent Actor hands it, so its Update and Workers see the same.
- Spreading `root` on the View's own element hands it the parent's `ref` and `style`, so `motion.create(RowView)` animates it, with no wrapper element, and it stays memoized. A View whose Instance has stopped keeps drawing its last data, so `AnimatePresence` can play its exit.
- A View re-renders only when what it read of its own Instance changes, its Model, State, Props, data or set of Children, or its `ref` or `style` does: one that reads only `children` is not drawn for a new Model. Many Messages handled in a row make one render.
- `View.app` makes and owns the app's one Runtime. `DemoApp.useRuntime()` returns its `AppRuntime` from anywhere on the page: `{ name, runtime, seeking, seek, toHead, fork, startOver, reopen, start, stop, failure, subscribe }`. `runtime` is the Runtime, `null` until the first mount and on a server, and the same object through every Seek, Fork, start over, stop and start, and a new one after `reopen`: reach any Instance from `runtime.root`, or with `runtime.at(path)`, whose `workers` say what its Workers are doing: running, finished, or failed. What it Provides is in its Blueprint. The App keeps no History. `seek(snapshot)` draws a Snapshot through a Runtime in `mode: 'snapshot'`, while the Runtime runs on, and `toHead()` draws the Runtime again; `seeking` is the Snapshot drawn, or `null`. `fork(snapshot)` has the Runtime `restore` the Snapshot, its work starting again, and draws it. `startOver()` starts the app over from init. `reopen({ before, provide, running, alone })` opens the app again as a page load would, its Attachments still attached: the Runtime and its Layer let go, the Layer built again with `provide`'s services beside it, `before` run on its services, then a new Runtime from init, running unless `running` is `false`; it gives the new Runtime. With `alone`, `{ actor, view, input, props, emitted }`, the Runtime is that Actor's, drawn with `view` in place of the app's root, until a reopen without it. One that fails once the last Runtime is let go opens the app again on its own Layer, so the app is never left without one. `stop()` stops every Worker, Command and Provide, and a click does nothing until `start()` runs it again from what its Instances hold. A Seek, start, stop, Fork, start over or reopen that fails is logged with `console.error` and kept as `failure`, `{ what, error }`, until one succeeds. Looking back at any Message and Forking from it is DevTools' work: its Recorder, in `@kestack/devtools-kabuki`, keeps the entries and Seeks with `Snapshot.replay`.
- Work that must survive a stop or a Fork belongs in a Worker: Commands running at a stop are lost, and none runs again. The outside world is not rewound.
- What changes over time arrives as Messages: a Worker Sends a `Tick` or its progress, and the View draws the Model. motion can smooth what it draws from one Message to the next.
- `View.app` does not compile until its `layer` covers every Capability the tree still needs; a tree that Requires nothing needs no `layer`.
- Give `attach: [(app) => stop]` to run something beside the app, such as a devtool: each Attachment is called with the app's `AppRuntime` once its Runtime is made at the first mount in a browser, never on a server, and its `stop` at the last unmount or a hot reload. It holds the same object `useRuntime` returns, always read as it is now, and `app.subscribe` tells it of each change. One that throws is logged with `console.error`, and the app and the other Attachments run on. `Start.app({ …, attach })` hands them on in the same way. `Start.app({ …, loading })` is what the App Shell paints until the app is drawn.

### Faking a service in the browser

A Fake stands in for a service the app uses, and a FakeWorld runs an app's
Fakes behind one Layer. Here a Fake says whether a newer build is out, and
its one control puts one out; DevTools, or a test, runs it by name.

```ts
import { Fake, FakeWorld } from '@kestack/kabuki/fake';

const NewBuild = Schema.Struct({ newer: Schema.Boolean });

export const newBuild = Fake.make({
  name: 'newBuild',
  state: NewBuild,
  initial: { newer: false },
  controls: {
    PutOutNewerBuild: Fake.control(NewBuild, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (s) => ({ ...s, newer: true })),
    ),
  },
  layer: (state) =>
    Layer.succeed(OnOutdated, {
      newer: SubscriptionRef.get(state).pipe(Effect.map((s) => s.newer)),
      waited: SubscriptionRef.changes(state).pipe(
        Stream.filter((s) => s.newer),
        Stream.take(1),
        Stream.runDrain,
      ),
    }),
});

export const world = FakeWorld.make([newBuild, computers], {
  start: { computers: { names: ['mac', 'pc'] } },
});

const program = Effect.gen(function* () {
  const outdated = yield* OnOutdated;
  yield* world.control('newBuild', 'PutOutNewerBuild', {}); // 'done'
  yield* outdated.waited;
  yield* Effect.flip(world.control('newBuild', 'Rollback', {}));
  // 'newBuild has no control Rollback'
}).pipe(Effect.provide(world.layer));
```

- A FakeWorld builds its Fakes' Layers in the order they are listed, and a Fake's Layer may use the services of the Fakes before it: a Fake of local storage listed first serves the Fakes after it that keep something there.
- A Fake's state is a `SubscriptionRef` its FakeWorld makes when its Layer is built, from `initial`, or from `start` for the Fakes it names. Its Layer reads it and watches it change; a control changes it.
- A control is the Schema of its payload and what it does, which fails with a reason a person can read. `Fake.control` takes the state's Schema first only to type the state it is handed: TypeScript does not carry the state from `Fake.make` into a call written inside it.
- `world.control(fake, control, payload)` takes the payload as DevTools sends it, unknown, and decodes it by its Schema. It never dies on bad input: each refusal is its failure, a string.
- `world.fakes` gives a UI what it draws: each Fake's name, state Schema, state now and controls, each with its payload Schema, again after every change. It is empty until the Layer is built and once its Scope closes.
- Nothing is kept: each build starts again. Building the Layer twice makes two worlds, each read by its own Layers; `fakes` and `control` follow the latest one still open, then the one before it.

### Running it, looking back, and drawing it before it runs

A Runtime runs outside React too, as a test or a server does. It keeps no
History: subscribe to keep the entries it plays, and replay them on a
Snapshot to look back. A Snapshot saves as plain JSON.

```tsx
// Made stopped, so the log kept beside it misses no entry.
const runtime = Runtime.make(ListLive, { running: false });
const start = runtime.snapshot;
const log: Array<Entry> = [];
runtime.subscribe((entries) => log.push(...entries));
await runtime.start();

const list = runtime.root.path;
runtime.root.send({ _tag: 'Added' }); // entry 0
runtime.at(list)?.send({ _tag: 'Added' }); // entry 1, the same Instance

// The app right after entry 0, as plain data; the Runtime stays where it is.
const past = Snapshot.replay(ListLive, start, log.slice(0, 1));
const second = Path.check(ListLive, 'List/rows[1]')!;
Snapshot.at(past, second); // undefined: not started yet
log.filter((e) => e.to === list); // entries 0 and 1

// Drawn as it is now, or as a Snapshot, where a click does nothing.
<Kabuki of={runtime} view={ListView} />;
<Kabuki of={past} view={ListView} />;

// Going back: the Runtime becomes the Snapshot, and its work starts again.
await runtime.restore(past);

// Stopped, nothing runs and a Send is refused.
await runtime.stop();
await runtime.start();

// Saved as plain JSON, to carry on from later.
const saved = Snapshot.save(ListLive, runtime.snapshot);
const again = Runtime.make(ListLive, {
  snapshot: Snapshot.load(ListLive, saved),
});
```

- `Runtime.make(actor, { snapshot, input, layer, running })` makes the app's one Runtime, running from the moment it is made, from a Snapshot or else from the root's Input, with the app's Layer, which must cover what the tree still needs. While it runs, every Message Sent goes straight to its Instance: its Update runs, the Instance writes what it gives and brings its own Children in line, and its Commands run. `stop()` stops every Worker, Provide and Command, and Time with it; `running` is then `false`, a Send is `refused` and changes nothing, and Operations fail with `Stopped`. `start()` runs again from what the Instances hold: Workers and Provides start from their data, and no past Command runs again, as for a Runtime made from a saved Snapshot. `start()`, `stop()`, `restore()` and `dispose()` are Promises; Effect code makes one with `Runtime.scoped`, let go when its Scope closes.
- The root may take Props, as a Child does: `Runtime.make(actor, { input, props })` gives them, required when its Actor declares them, live or in `mode: 'snapshot'`. `runtime.setProps(props)` hands it new ones as a parent does after its Update: the root brings its Children in line and starts or stops the Workers that read them, and runs none of its rules. So a test or a tool can run any Actor as a root. Props are never in the log, so Replay from entries alone does not see the change.
- A Send is through an Instance: `runtime.root` is the root, and `runtime.at(path)` is the Instance at a Path, or `undefined` when none is there now. `send` says what became of the Message, and is `refused`, not thrown as `Stopped`, while the Runtime is stopped. A Path taken from a Snapshot carries its Actor, so the Instance `runtime.at` gives takes only that Actor's Messages. `Path.check(actor, text)` turns text written by hand into one, if the root's Blueprint has a Child at every segment; it says nothing of whether an Instance is there now.
- `runtime.snapshot` is the app as plain data, read from the Instances when asked. Two Snapshots taken around one Message share every Instance it did not change, so `Snapshot.changes` between them is cheap. Read any Instance in one with `Snapshot.at(snapshot, path)`.
- A Runtime keeps no History. Make it with `running: false`, keep its Snapshot as the start, keep the entries `subscribe` hands you, then `start()`. Work can Send as it starts, and a listener that subscribes after that misses those entries. Each entry is a plain object with `to`, `message`, `at` and `from`, so one Instance's entries are a filter: `.filter((e) => e.to === path)`.
- `Snapshot.replay(actor, start, entries)` is the app right after the entries: they are played on a Runtime in `mode: 'snapshot'`, the same Instance code the live app runs, with no work and nothing Sent. An entry that no longer fits the code is warned of once and skipped. DevTools' Recorder keeps a log this way, and draws any Step with it.
- Going back is `runtime.restore(snapshot)`: all work stops, the Runtime becomes the Snapshot and carries Time on from its Time, an Instance at the same Path is kept as the same object, and the work starts again if it was running. No Command runs.
- `<Kabuki of={…} view={…} />` draws a Runtime as it is now, what its Views Send going to it while it runs, or a Snapshot, through a Runtime in `mode: 'snapshot'`, what its Views Send dropped. `View.app` is the same with the Runtime made and owned for you.
- `Snapshot.save(actor, snapshot)` writes every Instance through its Actor's Schemas, and `Snapshot.load` reads it back through them, throwing if it no longer fits the code; `Runtime.make(actor, { snapshot })` carries on from it. So the encoded side of every Schema must be JSON-safe, and then it is plain JSON: a `Date` as `Schema.DateFromString`, an `Option` as `Schema.OptionFromNullOr`.
- Where it is kept is the app's business. A server saves the Snapshot as it changes, `Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue)).pipe(Stream.map((snapshot) => Snapshot.save(runtime.actor, snapshot)), Stream.debounce('100 millis'), Stream.runForEach(write))`, with a finalizer for the last write, and starts again from `Snapshot.load`.
- `View.app` draws the app before any Runtime exists: right after init, or at a `saved` Snapshot. A server or a static build gets the same HTML the client hydrates. The first mount makes the Runtime, running from that Snapshot; until then a Send is dropped.
- When the last mount closes, the Snapshot it was at is left in `registry` under the app's name, the root Actor's by default, and the next mount of an app with that name carries on from it: the same component mounted again, or a new one after a hot reload. New code reads it through the old Actor's Schemas and the new one's; one that no longer fits starts the app over, with a warning. With `startsFresh` an app leaves that Snapshot and starts from init. Give `name` when two apps share a root Actor and must not share a Snapshot; two apps of one name mounted at once is a console error.
