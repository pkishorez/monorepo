# @kestack/kabuki

An app as one tree of Actors outside React: each Actor a small state machine driven by Messages, one immutable Snapshot for the whole app, Effect running the work, and React only drawing it.

## Big picture

Kabuki is the Elm architecture, as [Foldkit](https://github.com/foldkit/foldkit)
builds it on Effect, organized as a tree of Actors and drawn by React. Each
Actor is a state machine and an actor at once: Messages are the only way it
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

The whole app is one immutable Snapshot, and handling a Message is a pure
function from one Snapshot to the next. There is one mailbox, and a Message is
handled before `send` returns. Around that pure core, everything that touches
the outside world is Effect: each Instance's work lives in nested Scopes, and
only the work a Message changed is stopped or started. An Actor's own
code reaches only the Capabilities it Requires. What its Children need bubbles
up until an ancestor Provides it, and the app does not compile until its Layer
covers the rest.

Core is four folders: `actor`, `snapshot`, `runtime` and `history`. The
Definition is your code: what can exist. An Actor's Shape and its Build
together are its Definition, one tree linked by its Children, and its
Blueprint is that tree as plain data, for any tool to read. The Snapshot is
what exists now, as plain data: `Snapshot.init` makes the first from the
root's Input, and `Snapshot.next` gives the next from one entry, purely.
The Runtime is a Snapshot kept alive, one per app: it holds the Snapshot
and no other data, runs the work it asks for, and Follows each new one,
changing only what differs. Stopped, the work stops and a Send is refused;
started again, the work starts from the Snapshot's data and no past Command
runs. The History is the add-on: a starting Snapshot plus the entries
played after it, a tree like git commits, kept beside a Runtime by whoever
wants one, as the React App does. The Runtime tells whoever subscribes the
entries it played, and a Snapshot read from a History is one a Runtime can
follow. So looking back is reading a Snapshot from the History, and going
back is moving its Head and handing the Runtime the Snapshot there: the
next Message grows a new Branch. A History is also what an app is saved as
and drawn from before it runs: on a server, at build time, and across a hot
reload. Why is
[ADR 0048](./docs/adr/0048-the-runtime-is-a-snapshot-kept-alive.md).

Beside its Model, State and Props, an Actor may read what it does not own,
its `data`: each entry declared in its Shape, read by a Worker the Runtime
owns, and set as a Data entry in the History, so Replay needs no read. How
it works is in [docs/data.md](./docs/data.md). On top of that,
`@kestack/kabuki/query` is a cached read: a Query, kept and shared in the
Query cache, and a Mutation, one write with optimistic patches, as
TanStack Query does them; [docs/query.md](./docs/query.md).

Routing is a Part on top, in `@kestack/kabuki/routing`, that core never
imports: a page is an Actor with a place in the URL. The router is read down
from the pages' definitions, so any build can import it and name a Route by
type. One Router Actor above the pages holds the history and every move, so
a page move is one Message and a page is a Child coming and going. A page's
Loader is a Query: the page reads its answer as `data.loader`, from the
Query cache, and any Actor may read it, reload it or patch it. It routes in memory
by default; the browser's history and TanStack Router's are Adapters,
`browser()` and `tanstack()`. How it fits together is in
[docs/routing.md](./docs/routing.md).

Start, in `@kestack/kabuki/start` and its Vite plugin, serves a routed app
from a Cloudflare Worker: for a URL it runs the Loaders of the places it
names at once, sets every page's `data.loader` from what its Loader gave, and sends the HTML with the
Snapshot beside it, which the browser fills its Query cache from, hydrates and carries on from. It never
runs a Runtime on the server. A static page it draws at the build instead,
at each path the page lists, and keeps its data beside it, so the platform
answers it as a file and no Loader runs for it again. An app writes three files: its pages, its app
with its Document and what it needs in the browser, and its Loaders with what
they need on the server, as a Layer made once and one made per visitor; the
plugin writes every entry. Each
platform is an adapter the app names in its Vite config: Cloudflare Workers, or through
Nitro any host it has a preset for, Node, Bun, Vercel and AWS Lambda among them. For what stands in
front of the app, such as a service worker, Start serves its Pages, each with
how its first drawing is made, and its App Shell, which the browser draws the
app in at its own URL; it knows nothing of what uses them. How it works is in
[docs/start.md](./docs/start.md).

Kabuki is five Parts, each its own subpath and each using only the Parts
below it: core, `@kestack/kabuki`, defines and runs Actors and knows no
React; `@kestack/kabuki/query` keeps the reads from outside they share;
`@kestack/kabuki/react` draws them; `@kestack/kabuki/routing` gives
pages a place in the URL; `@kestack/kabuki/start` serves a routed app.
Query and react each use core alone. An
app takes as many as it needs, from the bottom up. A Part's path gives
only the values an app is made of: `Actor`, `Blueprint`, `Command`,
`Address`, `History`, `Snapshot`, `Runtime` and `Stopped`; `Query`,
`QueryCache`, `QueryResult`, `QueryStore` and `Mutation`;
`Kabuki`, `View`, `useChild`, `useChildren` and `useLive`; `Page`,
`Router`, `useRouter`, `Navigation`, `Loading`, `browser`, `tanstack`,
`useElementScrollRestoration` and `useKeepScrollAnchor`; `Start`.
Its types are apart, at the Part's `/types` path, for code that has to name
one: `import type { Entry } from '@kestack/kabuki/types'`. Start has two
more paths for what runs on one side only, `/start/server` and
`/start/vite`. Why is [ADR 0047](./docs/adr/0047-values-and-types-have-separate-paths.md).

Beside the Parts, `@kestack/kabuki/fake` fakes the services an app uses,
in a browser, in plain Effect: nothing is kept, and it knows nothing of
DevTools or RPC. A Fake is one service: its state, as a Schema, the
controls a person or an agent may use on it, and its Layer over the state.
A FakeWorld is an app's Fakes together: one Layer, every Fake as it is now
as a Stream, and one way to run a control by name, as DevTools sends it.

Stories put the app somewhere in fake mode, from the same tree, for a test,
a person in DevTools, or an agent: each Story is one moment, what happens
and what must then be true, typed by its Actor, and playing one opens the
app on a new build of the world and plays the path to it, then says what
held.
They are in [docs/stories.md](./docs/stories.md).

What each part of Kabuki does, how they work together, and where a change
goes, is in [docs/story.md](./docs/story.md). Read the language in
[CONTEXT.md](./CONTEXT.md), the decisions in
[docs/adr/](./docs/adr/), how the History works in
[docs/history.md](./docs/history.md), an Actor's data in
[docs/data.md](./docs/data.md), and Queries in
[docs/query.md](./docs/query.md). Why the code inside is as it is, is in
[docs/core.md](./docs/core.md), [docs/react.md](./docs/react.md) and the end of
each other page. A live demo, Opening an app, is at `/demos/opening-an-app` in the docs app: every concept in one story, drawn as the tree.

## Install

```sh
pnpm add @kestack/kabuki effect react
```

- `effect`: Schemas describe Inputs, Models, States and Messages, and every
  one is checked against its Schema as it is made; Workers, Commands and
  Capabilities are Effect values and Layers.
- `react`: `@kestack/kabuki/react` draws the tree with React components.
- `react-dom`, optional: Start draws pages with `react-dom/server` and hydrates them with `react-dom/client`.
- `vite`, optional: `@kestack/kabuki/start/vite` is a Vite plugin.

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
| `Address.parse`     | Reads an Address into its root and its segments: the State, slot, key and count of each Child on the way.                                                                                                                                                                                                                                        |
| `Address.parent`    | Gives the Address of an Instance's parent, or nothing for the root.                                                                                                                                                                                                                                                                              |
| `Address.place`     | Gives an Instance's place in the root's Blueprint: its Address without keys and counts.                                                                                                                                                                                                                                                          |
| `Address.within`    | Says whether an Address is another one or below it.                                                                                                                                                                                                                                                                                              |
| `Address.check`     | Turns text written by hand into an Address of the root's tree, if the root's Blueprint has a Child at every segment.                                                                                                                                                                                                                             |
| `History.init`      | A History with no entries, starting from a Snapshot.                                                                                                                                                                                                                                                                                             |
| `History.add`       | Writes one entry, or a list of them in order, after the Head and moves the Head to the last; after an entry that already has one after it, they grow a new Branch. It gives the new History.                                                                                                                                                     |
| `History.move`      | Gives the same History with its Head at any entry, or at the start, so the next entry grows from there.                                                                                                                                                                                                                                          |
| `History.entry`     | Finds the entry with an id, if the History still has it.                                                                                                                                                                                                                                                                                         |
| `History.entries`   | Gives the path to an entry, the Head by default: the entries from the start to it, oldest first, as a plain list to filter.                                                                                                                                                                                                                      |
| `History.all`       | Gives every entry, on every Branch, oldest first.                                                                                                                                                                                                                                                                                                |
| `History.children`  | Gives the entries that follow an entry, or the start, oldest first.                                                                                                                                                                                                                                                                              |
| `History.tips`      | Gives the last entry of every Branch, the ones nothing follows yet, oldest first: with `entry(h, id).parent` and `children`, how a tool walks the History.                                                                                                                                                                                       |
| `History.snapshot`  | The Snapshot right after any entry, the Head by default, or at the start, played from the start and the Messages alone.                                                                                                                                                                                                                          |
| `History.replay`    | The same as an Effect that yields to the page as it plays, so a long History never freezes it.                                                                                                                                                                                                                                                   |
| `History.compact`   | Keeps only a Window on the Head's Branch: the start moves forward to the Snapshot right before the oldest entry kept, the entries kept keep their ids, and what does not grow from there is gone.                                                                                                                                                |
| `History.save`      | The History as plain JSON: its start, its entries and its Head, every value as its Schema's encoded side.                                                                                                                                                                                                                                        |
| `History.load`      | A History saved before, read with the Actor's code as it is now. It throws if the start no longer fits; an entry that no longer fits warns and is skipped, or fails at once with `onMismatch: 'fail'`.                                                                                                                                           |
| `Snapshot.init`     | The app right after init, from the root's Input.                                                                                                                                                                                                                                                                                                 |
| `Snapshot.next`     | The Snapshot right after one more entry, purely, and what came of it: whether it was handled, ignored or dropped, the Commands asked for and what was Emitted.                                                                                                                                                                                   |
| `Snapshot.at`       | Finds the Instance at an Address in a Snapshot, with everything under it.                                                                                                                                                                                                                                                                        |
| `Snapshot.workers`  | The Workers the data asks for at an Instance, from the Snapshot and the root's Actor alone: each by its name, and its key for one of `each`, as a running Runtime runs them there.                                                                                                                                                               |
| `Snapshot.isMany`   | Tells the list of an `each` Child from one Instance in an Instance's Children.                                                                                                                                                                                                                                                                   |
| `Snapshot.save`     | The Snapshot as plain JSON, every value as its Actor's Schemas encode it.                                                                                                                                                                                                                                                                        |
| `Snapshot.load`     | A Snapshot saved before, read with the Actor's code as it is now; it throws, saying why, if it no longer fits.                                                                                                                                                                                                                                   |
| `Runtime.make`      | Makes the app's one Runtime of an Actor, from a `snapshot` or from the root's `input`, with the app's Layer. It runs from the moment it is made; with `running: false` it runs nothing until `start()`.                                                                                                                                          |
| `Runtime.scoped`    | The same for Effect code: on its clock, and let go when its Scope closes.                                                                                                                                                                                                                                                                        |
| `runtime.snapshot`  | The app as data, now.                                                                                                                                                                                                                                                                                                                            |
| `runtime.running`   | Whether the Runtime runs: its Workers, Provides and Commands, and the Messages Sent to it.                                                                                                                                                                                                                                                       |
| `runtime.root`      | The root Instance, typed and live, for code outside the tree: reads any Instance's data, Children, by key with `child(slot, key)`, and Workers, asks its Operations, `try`s a Message to see what it would do, Sends to it and learns what became of the Message, and waits `until` its data passes a test.                                      |
| `runtime.at`        | The live Instance at an Address, the same one walking down from the root reaches; none if it is not in the tree now.                                                                                                                                                                                                                             |
| `runtime.follow`    | Becomes a Snapshot handed in and carries Time on from its Time, changing only what differs: work both Snapshots ask for is not touched. With `restart: true` all work stops and starts again from it. No Command runs.                                                                                                                           |
| `runtime.start`     | Runs again from its Snapshot: the Workers and Provides its data asks for start. No past Command runs again.                                                                                                                                                                                                                                      |
| `runtime.stop`      | Stops every Worker, Provide and Command, and Time with it; a Send is refused until it starts again.                                                                                                                                                                                                                                              |
| `runtime.subscribe` | Calls a listener, once the Messages Sent are all played, with the entries played since its last call, oldest first; and with none on every start, stop and Snapshot followed. It returns how to stop.                                                                                                                                            |
| `runtime.changes`   | The Snapshot as an Effect Stream: now, then whenever the app settles; a slow reader gets only the latest.                                                                                                                                                                                                                                        |
| `runtime.work`      | What the running app is doing now, never in a Snapshot: each live Instance's Workers and reads, waiting, running, finished or failed, its Commands still running and its Provides; the latest failures, kept after their Instance stops; and whether it is settled.                                                                              |
| `Stopped`           | What an Operation asked from outside the tree fails with once its Instance has stopped or while the Runtime is stopped, and what an `until` fails with once its Instance has stopped. A Send never throws it: it is refused.                                                                                                                     |

### `@kestack/kabuki/react`

| Export         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Kabuki`       | Draws a Runtime or a Snapshot with the root's View, `<Kabuki of={runtime} view={AppView} />`: a Runtime as it is now, what its Views Send going to it while it runs; a Snapshot, as `History.snapshot` gives one, as it is, what its Views Send dropped.                                                                                                                                                                                                                |
| `View.make`    | Defines how one built Actor is drawn, one function for every State, as a React component that takes the Instance, and a `ref` and `style`, from its parent; the View carries its Actor as `.actor`.                                                                                                                                                                                                                                                                     |
| `View.app`     | Turns the root's View, with the Layer that gives what the tree Requires, into one React component that makes and owns the app's one Runtime, made at the first mount, and keeps the app's History beside it; `useRuntime` gives its `AppRuntime`: the Runtime, the History and its Window, and the Step it Seeks. It Seeks any Step, Forks, and stops and starts, always on the same Runtime. Drawn before it runs, on a server too, from a saved History if given one. |
| `View.lazy`    | A View of the Actor it is given first, whose code is loaded the first time it is drawn, or on `preload()`; a server waits for it before it sends, and tells the App's `onLazyView`.                                                                                                                                                                                                                                                                                     |
| `View.preload` | Loads the lazy Views made with these ids, so a browser hydrating a page a server drew never waits on their code.                                                                                                                                                                                                                                                                                                                                                        |
| `useChild`     | Reads one Child's Model, State and Props from its parent's View, to draw, or only what an optional selector picks; it can never Send.                                                                                                                                                                                                                                                                                                                                   |
| `useChildren`  | Reads the Instances of an `each` Child the same way, in order; only the component that calls it re-renders, as they change or as what the selector picks does.                                                                                                                                                                                                                                                                                                          |
| `useLive`      | Says whether the app is drawn as it is now, not at a past Step, so an effect that touches the page around it, like its scroll, can stay still under Time Travel; always outside an app, never on a server.                                                                                                                                                                                                                                                              |

### `@kestack/kabuki/query`

| Export                 | What it does                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Query.make`           | Makes a Query, one named, cached read: the Schemas of its args, success and error, the Effect that answers it, its placeholder, Stale time, `gcTime`, tags and `persist`. |
| `query.result`         | The Query's half of a Shape's `data` entry: the Schema of its `QueryResult`, `Pending` until an answer is set.                                                            |
| `query.follow`         | The Query's half of a Build's `data` entry: its args from what the Instance holds, and a read that follows that key in the Query cache.                                   |
| `query.reload`         | A Command that fetches a key again, fresh or not; `reloadEffect` is the same as an Effect.                                                                                |
| `query.prefetch`       | A Command that fetches a key with no answer, a stale one or a failure; `prefetchEffect` is the same as an Effect.                                                         |
| `query.set`            | A Command that sets a key's answer, as if it had just arrived; `setEffect` is the same as an Effect.                                                                      |
| `query.patch`          | A patch of a key's answer, for a Mutation's `optimistic`; `patchEffect` changes the answer kept, as an Effect.                                                            |
| `QueryCache`           | The Capability that keeps every Query's answers, one entry per key, shared by every reader, outside the Snapshot.                                                         |
| `QueryCache.layer`     | Makes the Query cache, with its default `staleTime` and `gcTime`, `maxEntries` (50) and the `store` it persists to; Start provides one in the browser.                    |
| `QueryCache.follow`    | Reads a key for as long as the Scope lasts, setting each change: what `query.follow` reads with.                                                                          |
| `QueryCache.reload`    | A Command that reloads every key some tags name; `QueryCache.reloadEffect` is the same as an Effect.                                                                      |
| `QueryCache.clear`     | A Command that drops every answer, the store's too, as a sign-out does; `QueryCache.clearEffect` is the same as an Effect.                                                |
| `QueryResult.schema`   | The Schema of a Query's results, from its success and error Schemas, so a Snapshot keeps them.                                                                            |
| `QueryStore.memory`    | A store in memory, for tests.                                                                                                                                             |
| `QueryStore.indexedDb` | A store in the browser's IndexedDB, in a database of its own; with none, as on a server, it keeps nothing.                                                                |
| `Mutation.make`        | Makes a Mutation, one write as an Effect: run, it lays its optimistic patches, writes, then reloads the keys its tags name; a failure takes the patches off.              |

### `@kestack/kabuki/routing`

| Export                        | What it does                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Page.define`                 | Says what a page is: an Actor definition with a place in the URL, its params, query, `loader` (its Loader's Schema, read as `data.loader`) and tags, Render Mode if later than the page above it (`dynamic` or `client`), Metadata, the definitions of the pages under it, and its own Schemas, `data` and Queries. Its Loader as a Query is `page.query`, made with the router.                                       |
| `page.build`                  | Says how a page behaves, as an Actor's `build` takes it, with the build of each page under it in `pages`; a page is drawn with `View.make`.                                                                                                                                                                                                                                                                            |
| `Page.notFound`               | What a Loader fails with when its place is not found.                                                                                                                                                                                                                                                                                                                                                                  |
| `Page.redirect`               | What a Loader fails with to send the app to another of its Routes, or to a whole URL outside it; `{ permanent: true }` makes a server answer `308` rather than `302`.                                                                                                                                                                                                                                                  |
| `Page.NotFound`               | The Schema of a Loader's not-found failure, to carry it over the wire.                                                                                                                                                                                                                                                                                                                                                 |
| `Page.Redirect`               | The Schema of a Loader's Redirect, to carry it over the wire.                                                                                                                                                                                                                                                                                                                                                          |
| `Page.Failure`                | The Schema of a `PageFailure`, what a page's Query fails with: why, and whether it is not found.                                                                                                                                                                                                                                                                                                                       |
| `Page.wholeQuery`             | A query field holding the whole query as written, every pair of it, a repeated or undeclared one too: for a page whose query is someone else's to say, as a signed request. Written back whole, the page's other fields over it.                                                                                                                                                                                       |
| `Router.define`               | Reads the app's router down from the root page's definition: a constructor per place, the URL both ways, each place's Metadata and Render Mode, every path, the typing of the Loaders, each with the options of its Render Mode, and how the Router behaves in the browser, such as how long a move waits for its data, `delay` (150 ms); a page that says `dynamic` under a client one is refused.                    |
| `Router.view`                 | Puts the Router above the root page's View: it holds the history and every move, and no page's data. It gives the Router's View, which `View.app` starts at its root, in memory, with `startAt`, its Input at a URL, and `href`, a Route's URL; an app on an Adapter starts it at the URL with `input: () => view.startAt()`. With `scrollRestoration: true` on the router it restores scroll as TanStack Router does. |
| `Router.Link`                 | Draws a plain `<a href>` to a Route, preloading it on hover, once in view, or never, going to an element on the page with `hash`, and leaving every scroll as it is with `resetScroll={false}`; the Router catches a plain click and moves the app.                                                                                                                                                                    |
| `Router.Retry`                | A button that loads every page on screen again, for a page whose Loader broke.                                                                                                                                                                                                                                                                                                                                         |
| `Router.push`                 | A Command that moves the app to a Route, as a new entry.                                                                                                                                                                                                                                                                                                                                                               |
| `Router.replace`              | A Command that puts a Route in place of the current entry, so Back skips it.                                                                                                                                                                                                                                                                                                                                           |
| `Router.back`                 | A Command that goes Back.                                                                                                                                                                                                                                                                                                                                                                                              |
| `Router.forward`              | A Command that goes Forward.                                                                                                                                                                                                                                                                                                                                                                                           |
| `Router.backTo`               | A Command that goes Back when the app came from a Route, and replaces the entry with it otherwise: closing a dialog with a Route of its own.                                                                                                                                                                                                                                                                           |
| `Router.reload`               | A Command that reloads the Query of every page on screen, as after a save; the pages and their Models stay. `Router.reload({ anew: true })`, when what the data belongs to changed, as the signed-in account: the Query cache is cleared and the data shown goes, held and then loading as on a move; with `hold: true`, held until the new data comes, the Command ending once it lands.                              |
| `Router.preload`              | A Command that prefetches the Query of every page on a Route, and loads the code of their lazy Views.                                                                                                                                                                                                                                                                                                                  |
| `browser`                     | A Layer that puts the app's URL in the browser's own history, for an app that owns the whole site or everything under its base; with no such Layer the app routes in memory.                                                                                                                                                                                                                                           |
| `tanstack`                    | A Layer that puts the app's URL in TanStack Router's history, for an app on a TanStack Start catch-all route; TanStack gets back every URL outside the base.                                                                                                                                                                                                                                                           |
| `useElementScrollRestoration` | Reads where an element, or the window, was scrolled on the entry drawn, and the anchor it kept, as scroll restoration kept it: for a virtual list that puts itself back.                                                                                                                                                                                                                                               |
| `useKeepScrollAnchor`         | Keeps where a list that puts itself back is, in its own terms, under the entry drawn; scroll restoration then leaves that list to put itself back.                                                                                                                                                                                                                                                                     |
| `Navigation`                  | The Capability the Router Provides to every page, which an Actor under a page that moves the app lists in its Requires.                                                                                                                                                                                                                                                                                                |
| `useRouter`                   | Reads the Router from a component drawn inside the app: the current Route and URL, the history, the move it holds while it loads as `pending`, the title, Back, Forward, reload and preload; `useRouter<Route>()` types its Routes as the app's.                                                                                                                                                                       |
| `Loading`                     | The Capability a page's Query asks, if the Layer has it, to load the data of places: the Loader RPC in Start's browser.                                                                                                                                                                                                                                                                                                |
| `Loading.memory`              | A `Loading` that runs the Loaders in place, written either way, for tests, stories and the server; beside `QueryCache.layer()` in an app's own Layer.                                                                                                                                                                                                                                                                  |

### `@kestack/kabuki/start`

| Export             | What it does                                                                                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Start.app`        | Takes the app's router, its root page's View, its Document, what the Actors Require in the browser, checked against them, its `name` there, what to `attach` there, and how the Query cache it provides there is made, `queryCache`: what `src/app` default-exports. |
| `Start.Document`   | The plainest Document, Start's parts in an English page: what an app that gives none is drawn in.                                                                                                                                                                    |
| `Start.Head`       | Draws, in the Document's `<head>`, the charset and viewport (its own with `viewport`), the Metadata, and the styles and chunks the page needs.                                                                                                                       |
| `Start.Scripts`    | Draws, at the end of the Document's `<body>`, the saved History as JSON and the script that hydrates the page.                                                                                                                                                       |
| `Start.useDrawn`   | Reads when and by which build the server drew the page, and whether the component asking was in that drawing or drawn later by the browser.                                                                                                                          |
| `Start.useRuntime` | Reads the app's `AppRuntime` from the Document, as `useRuntime` gives it, for devtools drawn around it; `null` on the server.                                                                                                                                        |
| `Start.pages`      | Where the server answers the Pages as JSON (`Pages`, from `@kestack/kabuki/start/types`): the build, where the App Shell is, and every page with its path, whether it has params, and its Render Mode.                                                               |

### `@kestack/kabuki/start/vite`

| Export       | What it does                                                                                                                                                                                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`      | The Vite plugin: builds for the platform its adapter names, finds the app's two files by name, writes Start's handler, the server's and the browser's entries, names every lazy View by its module, draws the static pages and keeps their data once the client is built, and serves SSR in dev; works under Alchemy's `Website.Vite`. |
| `cloudflare` | Cloudflare Workers, for `start({ platform: cloudflare() })`: the server built as one module in its edge form, handed the Worker's env, the Cloudflare Cache and the build's files from its assets.                                                                                                                                     |
| `nitro`      | Any Nitro preset, for `start({ platform: nitro({ preset: 'vercel' }) })` beside Nitro's own plain `nitro()` plugin, which it hands the preset; Nitro builds the server for the host and serves the assets.                                                                                                                             |

### `@kestack/kabuki/start/server`

| Export                          | What it does                                                                                                                                                                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prerender`                     | Draws every static page of the app and keeps each static place's data, from what the app's two files export: what the plugin runs at the build, handed how to write a file; an app calls it only in a test.                                                                                       |
| `handler`                       | Makes Start's handler, which knows no platform, from what the app's two files export: what the plugin's handler module runs; an app calls it only in a test.                                                                                                                                      |
| `Start.server`                  | Takes Loaders that Require nothing alone, or first what they Require on the server, a `layer` made once and a `visitor` made per request, then the Loaders with `.loaders(…)`, checked against both, a static place's `paths` against the layer alone: what `src/loaders.server` default-exports. |
| `Start.env`                     | Reads the platform's env, typed as the app says it is, from `Start.Env`.                                                                                                                                                                                                                          |
| `Start.Env`                     | The service holding the platform's env for this request: a Worker's bindings, or the process's.                                                                                                                                                                                                   |
| `Start.Request`                 | The service holding the request being answered, for the visitor and the dynamic and client Loaders only.                                                                                                                                                                                          |
| `Start.ResponseHeaders`         | The service a dynamic or client Loader, or the visitor, adds headers to its response with, as a refreshed session's `set-cookie`.                                                                                                                                                                 |
| `serveCloudflare`, `serveNitro` | Start's handler as the platform's server entry: what the entry the plugin writes default-exports; an app never calls them.                                                                                                                                                                        |

### `@kestack/kabuki/fake`

| Export              | What it does                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Fake.make`         | Says what a Fake is: its name, the Schema of its state and where it starts, its controls, and its Layer, the service the app uses, built over the state as a `SubscriptionRef`. It holds no state itself.                                                                                                                                                                                          |
| `Fake.control`      | Makes one control from the Schema of the state it changes, which types it, the Schema of its payload, and what it does to the state, failing with a reason a person can read.                                                                                                                                                                                                                      |
| `FakeWorld.make`    | Puts an app's Fakes together, each name once, with where some `start` in place of their `initial`, and the app's openings under `stories`; it throws on a name given twice, or two sibling Stories of one id.                                                                                                                                                                                      |
| `FakeWorld.Playing` | A `Context.Reference`, `false` unless the world is built to play a Story: a Fake that remembers its state across page loads loads none of it while it is `true`.                                                                                                                                                                                                                                   |
| `world.layer`       | Every Fake's service merged: built, it starts each Fake's state in its Scope, and its Scope closed, that world ends. Built again, the latest build still open is the one `fakes` and `control` follow.                                                                                                                                                                                             |
| `world.fakes`       | Every Fake as it is now, as a Stream, and again after any change: its name, the Schema of its state, its state and its controls, each with the Schema of its payload; empty while no build is open.                                                                                                                                                                                                |
| `world.control`     | Runs one control by its Fake's name and its own, its payload decoded by its Schema: it ends `'done'`, or fails with why not, a Fake or control not found, a payload refused, no world started, or the control's own reason.                                                                                                                                                                        |
| `world.stories`     | The app's openings, the root Actor's Stories, as `FakeWorld.make` was given them under `stories`.                                                                                                                                                                                                                                                                                                  |
| `Story.for`         | Takes a built Actor and gives `story(name, { steps, expect, next })`, typed by it, its `expect` reading the world beside the Instance, with `story.send` and `story.child` beside it.                                                                                                                                                                                                              |
| `Story.control`     | A step that runs one control of one Fake by name.                                                                                                                                                                                                                                                                                                                                                  |
| `Story.list`        | Every Story from the openings, each opening first and depth first, with its id, name, depth, parent and Actor; it throws when two siblings share an id.                                                                                                                                                                                                                                            |
| `Story.details`     | Every Story as `Story.list` gives it, with its `about`, its steps, whether it has an `expect`, and how many Stories follow it: what a person picking one reads.                                                                                                                                                                                                                                    |
| `Story.play`        | Plays the path to one Story on a Stage, on the first Instance of the opening's Actor from the root down and gives its Report: the app opened on a new build of the world, the opening's controls run before it starts, then each step once the app is settled, each `expect` checked once the app has settled and then on each later Snapshot and each change to a Fake's state, within a timeout. |
| `Story.headless`    | A Stage for tests, with no browser, from the root Actor or a routed app's `Router.view` at a `url`: each opening builds the world anew in a Scope of its own and makes a new Runtime of the app on it.                                                                                                                                                                                             |
| `Story.stage`       | The Stage of an app in a browser, from its `AppRuntime` and its FakeWorld: each opening reopens the app on a new build of the world, its Attachments still attached.                                                                                                                                                                                                                               |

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

| Path                            | Types                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kestack/kabuki/types`         | `InitOf`, `UpdatesOf`, `WorkersOf`, `OperationsOf`, `SelfOf`, `InstanceOf`, `Held`, `DataEntry`, `Self`, `Single`, `ActorType`, `AnyActor`, `DefinedOf`, `BlueprintLevel`, `BlueprintRead`, `Asked`, `Entry`, `MessageEntry`, `DataSetEntry`, `From`, `Instance`, `Kept`, `SavedSnapshot`, `Tried`, `WantedWorker`, `LiveInstance`, `Needs`, `RuntimeOptions`, `Sent`, `WorkerStatus`, `ReadStatus`, `HistoryEntry`, `SavedHistory` |
| `@kestack/kabuki/react/types`   | `ViewPropsOf`, `ViewProps`, `ViewOf`, `Handle`, `ChildData`, `Root`, `AppRuntime`, `ReopenOptions`, `Attachment`, `Step`, `KabukiProps`                                                                                                                                                                                                                                                                                             |
| `@kestack/kabuki/query/types`   | `AnyQuery`, `QueryData`, `QueryOptions`, `QueryPatch`, `QueryRead`, `QueryCacheOptions`, `QueryCacheShape`, `MutationOptions`, `StoredAnswer`                                                                                                                                                                                                                                                                                       |
| `@kestack/kabuki/routing/types` | `Metadata`, `PageFailure`, `PageQuery`, `LoaderEntry`, `Preload`, `MoveOptions`, `ReloadOptions`, `RouterOptions`                                                                                                                                                                                                                                                                                                                   |
| `@kestack/kabuki/start/types`   | `DocumentProps`, `Drawn`, `StartApp`, `Pages`, `PageInfo`, `Platform`, `Handler`, `Host`, `PageCache`, `StartOptions`, `NitroOptions`                                                                                                                                                                                                                                                                                               |
| `@kestack/kabuki/fake/types`    | `Control`, `FakeNow`, `StartOf`, `StateOf`, `OutOf`, `ErrorOf`, `NeedsOf`, `Story`, `Opening`, `StoryOf`, `StoryOptions`, `StorySend`, `StoryChild`, `Step`, `SendStep`, `ControlStep`, `ChildStories`, `Place`, `ListedStory`, `Stage`, `Reopens`, `AppRoot`, `HeadlessOptions`, `Report`, `ReportStory`, `ReportStep`, `ReportFailure`                                                                                            |

`@kestack/kabuki/start/client` is there only for the browser entry the
plugin writes; an app never imports it.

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

- `Actor.define` takes only the name, a `description` of what the Actor is about, the Requires, the Schemas and what the Actor Emits, which fix every type, and imports nothing but other Shapes. The description is in its Blueprint. A struct is written as its fields, a tagged union as its cases by tag, each its fields or a `Schema.Struct` of them; a whole Schema works too. A case written as a struct is tagged with its key and keeps its annotations and checks, so a Message is described with Schema's own `description` annotation: `Toggled: Schema.Struct({ id: Schema.String }).annotate({ description: 'Mark one to-do done or not done' })`. Describe each Message a person sends through the View, and no other: DevTools' MCP tools list an agent only the described Messages, and count the rest, sent by Workers, Commands and Children, as internal. The Model is always a struct. The Shape's own `build` is checked against them: an Update that returns a State the Schema does not have, or a `state.user` read where there is none, does not compile. The Shape is `Auth`, the build `AuthLive`, side by side in one file; together they are the Actor's Definition.
- A build has two Levels. What is written at the top holds for as long as the Instance lives; what is written under `states`, in a State's block, holds while that State lasts. Each Level can hold `provides`, `children`, `on` and `workers`; the top alone holds `operations` and `data`.
- An Update gives only the fields of the Model that change; the rest stay as they are, and a Model whose fields all stay the same is the same object. An Update that returns a different `_tag` is a Transition: the old State's Children, Workers and Capabilities stop, the new State's start. A Child written at the top lasts through it.
- A level's `children` names each Child, made with `Actor.child`: `Actor.child(LoginLive, { … })`, the Actor, then when it exists, what it is handed and what the parent hears. `Actor.child` is typed by the level it is written in, its State narrowed in a State's block, so every function in it is checked against the parent's data and the Child's Actor. A Child that needs no Input and no Props is `Actor.child(TodosLive)`.
- What a Child tells its parent it Emits: its Update returns `emit`, checked against its `emits` Schema, and the slot's `emits` turns each into one of the parent's Messages, Sent to the parent right after. That Message is in the History as its own entry, Sent by the Child. An event the slot does not turn is not heard, so a Child fits any parent. Use Emits between a parent and its Child, and a Capability for what any Actor further down may need.
- A Worker is a named, scoped Effect given `self`: `send` to its own Instance, which says what became of the Message as an Operation's does, `get` and `changes` for its current data, `until` to wait for what it holds to pass a test, and `now` for the app's Time. A Provide's Layer is given the same `self`. `until` waits as long as the work does: bound it with `Effect.timeout` or `Effect.timeoutOption`, which run on the Runtime's clock. Written in the `Checking` block, `check` runs while that State lasts.
- Provides names the Capabilities a Level gives, `capabilities: [Session]`, beside the one Layer that builds exactly those: one named and not built, or built and not named, does not compile. Only the ones named reach the Children, so the Blueprint knows them with nothing running. The Layer is built each time its Level starts. A Capability that reads the Model reads it through `self`, so it never goes stale. It cancels out what the Children below it need; a need nothing cancels bubbles up to the app's Layer.
- Requires caps the Actor's own code: a Worker, Command or Provide that reaches for anything else does not compile. Update and init never see Capabilities.
- An Operation is a request code outside the tree makes of an Instance, and its response: the Actor's contract with the world outside it. `define` declares it, with what it is asked with, what it answers, one `result` or a `stream` of values, and, if named, its `error`: `operations: { rename: { args: { title: Schema.String }, result: Schema.String, error: Refused } }`. `build` answers it with an Effect, or a Stream: `operations: { rename: (self, { title }) => Effect }`. Its `self` reads the Instance and the Actor's Requires, `send`s it Messages and learns what became of each, and waits `until` what it holds passes a test; the History keeps each Message as Sent by the Operation, never its answer. Its args, answer, stream values and failure are checked against their Schemas, and an Operation answered but not declared does not compile. It is answered at the top of `build` alone, never in a State's block, so the live Instance has it in every State. Asked of an Instance that has stopped, or while the Runtime is stopped, and when its Instance stops while it answers, it fails with `Stopped`, from `@kestack/kabuki`.
- Outside code reaches the root Instance with `runtime.root`, typed and live, and any other by walking down its `children`, or straight with `runtime.at(address)`. A typed Instance repeats its State's tag as `_tag`, and checking it narrows `state` and `children`, so a Child a State holds is read after that check: `if (auth._tag === 'Authenticated') auth.children.todos`.
- Outside code tells an Instance with `send`, which says what became of the Message: `handled`, `ignored` with no rule for it in that State, `queued` behind one being handled, or `refused`, with the Instance gone, the Runtime stopped or the Message not matching its Schema. It waits on one with `until`, `yield* session.until((s) => s._tag === 'Running')`, which answers with the Instance narrowed as the test narrows it, from data the Snapshot holds, or fails with `Stopped`. Work that Sends and then waits is an Operation, so the caller asks once.
- `instance.child(slot, key)` is the Child of an `each` slot with that key, the one `children[slot]` holds under it, typed by the slot's Actor; none when the slot is not in the current State or no Child has the key. It is how code outside the tree, such as an RPC handler on a server running the Runtime, asks one keyed Instance an Operation:

  ```ts
  const chat = runtime.root.child('chats', chatId);
  if (!chat) return yield * new ChatNotFound({ chatId });
  const index =
    yield * chat.operations.prompt({ text }).pipe(Effect.timeout('30 seconds'));
  ```

  The Operation `send`s and waits `until` inside the Chat, so the handler writes nothing itself. If the Chat stops meanwhile the Operation fails with `Stopped`. Do not route through an Operation on the parent: an Operation's `self` holds its own Instance, not its Children.

- Outside code asks what a Message would do with `try`, before Sending it or instead: it is worked out from the Snapshot alone, so nothing is Sent, nothing runs and the History does not move. It answers `InstanceNotFound` once the Instance is gone; `Refused`, with the `reason`, when the Message does not match its Schema or its Update gives what its Schemas refuse; `Unhandled` with no rule for it in this State, with the States that have one in `handledIn`; `NoChange` when the rule changes nothing, asks for nothing and Emits nothing; or `Changes`: the `snapshot` after it, the `model` fields that change, the `commands` asked for, as `{ name, args }`, and the `emits` the Update gave.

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
- Props are what the parent says now, worked out again after each of its Updates: the Row declares them with `props` beside `input`, and its Update, its Workers' Conditions and its View read them. It never writes them, and a change runs none of its rules. Props equal to the last ones keep the Instance; new ones are not in the History, since Replay works them out again from the parent.
- Addresses are deterministic: `List/rows[0]#1` is the first `rows` keyed `0`, and a Child written in a State says so, as `Auth/Anonymous:login#1`. A key Invoked again gets `#2`, so a Message meant for the old Instance is dropped. An Address taken from a Snapshot knows its Actor, so only that Actor's Messages can be Sent to it.
- A Command is an errand, made once with `Command.make`: a name, the Schema of its args and the Effect it runs from them, ending with at most one Message. The Update asks for it with its args, `save({ id })`, which is plain data a test can compare; the args are checked when it runs. Nothing stops it but its Instance stopping, and there is no cancel. An Update may return a list of Commands; they run concurrently.
- A Worker runs for exactly as long as its Condition holds, read from the Model, State and Props whenever they change: where it is written, at the top or in a State, and within that always, `while` a test is true, or `each` key a function names, one Worker per key. Removing an id from `uploading` interrupts that upload and runs its finalizers; a finished upload Sends `Uploaded`, whose Update takes its key away. Stopping work is changing the Model.
- The Worker does the work and the Model keeps the story: every step the user could notice is a Message. A Worker must be able to start from the Model alone, because a Runtime made from a saved Snapshot, a Fork to an earlier entry, or a start after a stop starts every Worker whose Condition holds, and no Command runs again. A Worker that waits until a Time in the Model sleeps for `that - now`, so it waits only what is left. A finalizer never Sends.
- Time (`at`, `self.now`) is the app's stopwatch: 0 at init, carried on from the Snapshot's Time when a Runtime is made from one or follows one, counting while it runs, and standing still while it is stopped. Use it for how long things take inside the app, such as an animation or a countdown. For a moment in the real world, a session that expires or a reminder at nine, send a real date in the Message and have the Worker wait on the real clock, so it holds across a reload, a Fork or a server starting over.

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
      <RowView key={row.address} instance={row} />
    ))}
  </ul>
));

const DemoApp = View.app(AuthView, { layer: ServerLive });
```

- One function draws every State. It gets `_tag`, `address`, `model`, `state`, `props`, `children` (Handles: one for a Child that is always there, one or `undefined` for a `while` Child, a list for an `each` Child, each with its `address` and its `key`), `send` and `root`; a `switch` on `_tag` narrows `state` and `children`. The DOM stays across a Transition. It never sees Capabilities, so it draws a Replay exactly like the live app.
- A Child is placed with `<RowView instance={handle} />`, keyed in a list by its `address`. A parent View hands it only where to draw; data from the parent is the Row's Props, which the parent Actor hands it, so its Update and Workers see the same.
- Spreading `root` on the View's own element hands it the parent's `ref` and `style`, so `motion.create(RowView)` animates it, with no wrapper element, and it stays memoized. A View whose Instance has stopped keeps drawing its last data, so `AnimatePresence` can play its exit.
- A View re-renders only when its own Instance's Model, State, Props or set of Children changes, or its `ref` or `style` does. Many Messages handled in a row make one render.
- `View.app` makes and owns the app's one Runtime, and keeps the app's History beside it. `DemoApp.useRuntime()` returns its `AppRuntime` from anywhere on the page: `{ name, runtime, history, window, keep, seeking, seek, toHead, fork, startOver, reopen, start, stop, failure, subscribe }`. `runtime` is the Runtime, `null` until the first mount and on a server, and the same object through every Seek, Fork, start over, stop and start, and a new one after `reopen`: reach any Instance from `runtime.root`, or with `runtime.at(address)`, whose `workers` say what its Workers are doing: running, finished, or failed. What it Provides is in its Blueprint. `history` is the app's History, plain data: `History.entries(history)` gives the entries on the Head's Branch, each with `to`, `message`, `at` and `from`, the Instance that Sent it and what in it did, and `History.tips` the last entry of every Branch. `window` is how many entries it keeps, and `keep(n)` changes it. `seek(id)` draws the app right after that entry, on any Branch, `null` for the History's start, while the Runtime stays where it is, and `toHead()` draws the Runtime's Snapshot again; `seeking` is the Step drawn, `{ entry, at, snapshot }`. `fork(id)` moves the History's Head there, `null` for its start, and the Runtime follows the Snapshot there, its work starting again, so the next Message grows a new Branch. `startOver()` starts the app over from init with a new History, where `fork(null)` goes only to the History's start, which the Window moves forward. `reopen({ before, provide, running })` opens the app again as a page load would, its Attachments still attached: the Runtime and its Layer let go, the Layer built again with `provide`'s services beside it, `before` run on it, then a new Runtime from init with a new History, running unless `running` is `false`; it gives the new Runtime. One that fails once the last Runtime is let go opens the app again on its own Layer, so the app is never left without one. `stop()` stops every Worker, Command and Provide, and a click does nothing until `start()` runs it again from its Snapshot. A Seek, start, stop, Fork, start over or reopen that fails is logged with `console.error` and kept as `failure`, `{ what, error }`, until one succeeds.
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

A Runtime runs outside React too, as a test or a server does. Keep a
History beside it to look back at any entry and to go back to one. Either
saves as plain JSON.

```tsx
// Made stopped, so the History kept beside it misses no entry.
const runtime = Runtime.make(ListLive, { running: false });
let history = History.init(runtime.snapshot);
runtime.subscribe((entries) => {
  history = History.add(history, entries);
});
await runtime.start();

const list = runtime.root.address;
runtime.root.send({ _tag: 'Added' }); // entry 0
runtime.at(list)?.send({ _tag: 'Added' }); // entry 1, the same Instance

// The app right after entry 0, as plain data; the Runtime stays where it is.
const past = History.snapshot(ListLive, history, 0);
const second = Address.check(ListLive, 'List/rows[1]#1')!;
Snapshot.at(past, second); // undefined: not started yet
History.entries(history).filter((e) => e.to === list); // entries 0 and 1

// Drawn as it is now, or as a Snapshot, where a click does nothing.
<Kabuki of={runtime} view={ListView} />;
<Kabuki of={past} view={ListView} />;

// Going back: the Head moves, the Runtime follows, and a new Branch grows.
history = History.move(history, 0);
await runtime.follow(History.snapshot(ListLive, history), { restart: true });
runtime.root.send({ _tag: 'Removed', id: '0' }); // entry 2
History.children(history, 0).map((entry) => entry.id); // [1, 2]
History.tips(history).map((entry) => entry.id); // [1, 2]

// Stopped, nothing runs and a Send is refused.
await runtime.stop();
await runtime.start();

// Saved as plain JSON, to carry on from later: a History, or only a Snapshot.
const saved = History.save(ListLive, history);
const loaded = History.load(ListLive, saved, { onMismatch: 'fail' });
const light = Snapshot.save(ListLive, History.snapshot(ListLive, loaded));
const snapshot = Snapshot.load(ListLive, light);
const later = Runtime.make(ListLive, { snapshot });

// Drawn before it runs, on a server too.
const SavedApp = View.app(ListView, { saved });
```

- `Runtime.make(actor, { snapshot, input, layer, running })` makes the app's one Runtime, running from the moment it is made, from a Snapshot or else from the root's Input, with the app's Layer, which must cover what the tree still needs. While it runs, every Message Sent is played at once: it gives the next Snapshot, which the Runtime Follows, and its Commands run. `stop()` stops every Worker, Provide and Command, and Time with it; `running` is then `false`, a Send is `refused` and changes nothing, and Operations fail with `Stopped`. `start()` runs again from its Snapshot: Workers and Provides start from its data, and no past Command runs again, as for a Runtime made from a saved Snapshot. `start()`, `stop()`, `follow()` and `dispose()` are Promises; Effect code makes one with `Runtime.scoped`, let go when its Scope closes.
- A Send is through an Instance: `runtime.root` is the root, and `runtime.at(address)` is the Instance at an Address, or `undefined` when none is there now. `send` says what became of the Message, and is `refused`, not thrown as `Stopped`, while the Runtime is stopped. An Address taken from a Snapshot carries its Actor, so the Instance `runtime.at` gives takes only that Actor's Messages. `Address.check(actor, text)` turns text written by hand into one, if the root's Blueprint has a Child at every segment; it says nothing of whether an Instance is there now.
- A Runtime keeps no History, so keep one beside it. Make the Runtime with `running: false`, start a History from its Snapshot with `History.init`, add the entries `subscribe` hands you, then `start()`. Work can Send as it starts, and a listener that subscribes after that misses those entries. `History.add` gives a new History and leaves the one it was given as it was.
- `History.snapshot(actor, history, id)` is the app right after an entry, on any Branch, `null` for the History's start and the Head by default: a Snapshot, plain data played from the start and the Messages alone, which changes nothing. Read any Instance in it with `Snapshot.at(snapshot, address)`. `History.entries(history, id)` is the path to an entry as a plain list, so one Instance's entries are a filter: `.filter((e) => e.to === address)`. `History.replay` gives the same Snapshot as an Effect that yields to the page. A devtool with a saved History and no Runtime reads all of it the same way.
- Going back is a Fork, in two steps. `History.move(history, id)` moves the Head to an entry, `null` for the start, and `runtime.follow(snapshot)` makes the Runtime that Snapshot and sets its Time to the Snapshot's. The next Message grows a new Branch, and the old ones stay. `follow` is a diff by default: work both Snapshots ask for is not touched, and only what differs stops or starts. With `restart: true` all work stops, and every Worker and Provide the Snapshot asks for starts again from the Model alone, as the App's Fork does. No Command runs at a `follow`; stopped, only the Snapshot changes. A live Instance that is gone from the new Snapshot reads as it was when last read, and refuses a Send; one that is still there carries on.
- `<Kabuki of={…} view={…} />` draws a Runtime as it is now, what its Views Send going to it while it runs, or a Snapshot, what its Views Send dropped. `View.app` is the same with the Runtime made and owned for you, and a History kept beside it.
- `History.save(actor, history)` gives its start, its entries and its Head: each Message, and each Instance of the start, written through its Actor's Schemas and read back through them by `History.load`. So the encoded side of every Schema must be JSON-safe, and then it is plain JSON: a `Date` as `Schema.DateFromString`, an `Option` as `Schema.OptionFromNullOr`. A saved History never changes, and one whose Head is not one of its entries fails to load, as does one whose start no longer fits the code. For an entry that no longer fits, the default warns and Replay skips it; `onMismatch: 'fail'` throws at load. `Snapshot.save(actor, snapshot)` is the lightest, for an app that saves only what it is now: `Snapshot.load` reads it back, throwing if it no longer fits the code, and `Runtime.make(actor, { snapshot })` carries on from it.
- Where either is kept is the app's business. A server saves the Snapshot as it changes, `runtime.changes.pipe(Stream.map((snapshot) => Snapshot.save(runtime.actor, snapshot)), Stream.debounce('100 millis'), Stream.runForEach(write))`, with a finalizer for the last write, and starts again from `Snapshot.load`. One that keeps a History saves that the same way, with `History.save`.
- The Window is the History's: `History.compact(actor, history, n)` keeps only the last `n` entries on the Head's Branch. The start moves forward to the Snapshot right before the oldest entry kept, the entries kept keep their ids, and Time Travel reaches nothing before it. `0` keeps no entry, only the app as it is now, and `null` keeps every entry. Compact after each `History.add` to hold a History to its Window. An app made with `View.app` does that: it keeps 100 entries unless `window` says, and `keep(n)` on its `AppRuntime` changes it at any time. It remembers a Window changed that way in `localStorage` under its name, and starts from it after a reload, over the `window` it was given.
- `View.app` draws the app before any Runtime exists: with no History, right after init; with a `saved` one, at its Head, replayed through Suspense. A server or a static build gets the same HTML the client hydrates. The first mount makes the Runtime, running from the Snapshot at the Head; until then a Send is dropped.
- When the last mount closes, the History is left under the app's name, the root Actor's by default, and the next mount of an app with that name carries on from it: the same component mounted again, or a new one after a hot reload, whose code replays the old Messages. A Message that no longer fits the new code warns and is skipped, and a start that no longer fits starts the app over, with a warning. Give `name` when two apps share a root Actor and must not share a History; two apps of one name mounted at once is a console error.
