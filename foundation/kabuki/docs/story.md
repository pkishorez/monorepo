# The story of Kabuki

Kabuki has one job: run an app you describe as small parts that react to
messages. You say what each part holds and what each message does to it.
Kabuki runs the parts, remembers every step, and React draws them.

## One click, followed through

A shop has a cart. Someone clicks "Add to cart".

1. React drew the button. The click sends the cart one message: `Added`,
   with the product.
2. `core` hands the message straight to the cart, checks it, and runs the
   cart's rule for `Added`. The rule is a plain function. It gives back the
   cart with one more item, and asks for one piece of work: save it.
3. Only once all of that checks out does the cart write it. No other part is
   visited.
4. The cart starts the work it now asks for and stops what it no longer
   does. The save runs, and when it ends it sends a message too.
5. Whoever listens hears the message. Replaying the messages gives the same
   app again, which is how DevTools keeps a history and steps back through it.
6. React draws the cart again, and only the cart.

If the cart is a page, `routing` put it there when the URL said `/cart`, and
handed it the Static Data it shows. If the build drew the page first,
`start` did that, and the browser carried on from it.

## The layers

Kabuki is a stack of layers. The [README](../README.md) calls the five an app
takes its Parts.

```text
start      builds the app into an App Shell and static pages, and boots it in the browser
pwa        makes it installable and offline
routing    gives each screen a URL, and loads its Static Data
react      draws the app
core       runs the app: parts, messages, snapshots

fake       pretend worlds, for stories and tests
```

Each uses only the ones below it:

- **core** uses none. An app runs with no screen, in a test or on a server.
- **react** uses core. It only draws, so it never knows where data came from.
- **routing** uses core and react. A screen is a part of the app, drawn by
  React; the URL tree under it uses neither.
- **pwa** uses react for its page half, and none for its worker and build.
- **start** uses all four. It builds what the others make.
- **fake** uses core alone, and no layer uses it, so an app that does not ask
  for it never carries it.

So you can read one layer knowing only those below it, and an app takes only
as many as it needs.

## Inside each layer

```text
start
  app                  what an app writes, its Document, and the browser's boot
  render               draws a page, the App Shell and Static Data; the CDN Worker
  vite                 the plugin: dev, and the build that writes every file
pwa
  build                the options, the build's version, the Pages manifest; the Vite half
  worker               the Service Worker
  page                 status, head tags, install, online, kept pages
routing
  route                the URL tree, as plain data
  router               the Router Actor, where the URL lives, and every move
  mount                joins Routes to Actors and draws them
react                  the app, its one running copy, and how a part is drawn
  draw                 draws one part, its children, and a view loaded late
core
  actor                what a part is: its data, messages, rules and work
    definition         the one tree the rest of core reads
  snapshot             the whole app at one moment, as plain data
    instance           one part in it, and how to find and compare it
      path             who a part is and where it lives
  runtime              runs the parts, and reads or replays a snapshot
    instance           one live part: its data, its children, its messages
      effects          the work of one part
fake                   a pretend service, a world of them, and stories
```

## Two front doors

A layer that others build on has two ways in, and they are kept apart:

- `index.ts` is its **front page for the layers above**. They import nothing
  else of it.
- `public.ts` is what **users** import, as `@kestack/kabuki/react`, and
  `types.ts` is what they import as `@kestack/kabuki/react/types`.

So a name another layer needs does not become a promise to users. No layer is
built on start or fake, so their `index.ts` is for users.

A front page also keeps an app small. Start's Vite plugin reads `pwa/vite.ts`
and `pwa/build`, never a `.tsx` file, so loading the plugin does not load
React.

## The doors

A part uses only the parts below it. These are used from beside, so each is a
door, named in [monoverse.json](../monoverse.json).

Between the layers:

- **react**, **routing/route** and **routing/router**: the layers above are
  built on them.

Inside core:

- **actor**: the snapshot is of parts and the runtime runs them, so both
  read what a part is.
- **snapshot**: a part, its path and the log entries are plain data, and the
  live parts the runtime runs are built on them.

Inside start:

- **app**: the renderer draws it and the build writes it.
- **render**: the build, the dev server and the CDN Worker draw with it.

Inside pwa:

- **build**: the worker, the page and the Vite half all read its options,
  version and messages.

Start reads routing's and the PWA's `public.ts` and `types.ts`, an exception
named in [monoverse.json](../monoverse.json).

## Where a change goes

| A change like this                            | goes here                       |
| --------------------------------------------- | ------------------------------- |
| A part can say something new about itself     | `core/actor`                    |
| What one message does to a part               | `core/runtime/instance`         |
| When work starts, stops or fails              | `core/runtime/instance/effects` |
| Saving an app, or replaying its messages      | `core/snapshot`, `core/runtime` |
| When a part is drawn again                    | `react`                         |
| A Route can say something new                 | `routing/route`                 |
| How a path or its query is written            | `routing/route`                 |
| Back, forward, a blocker, or a redirect       | `routing/router`                |
| What a Route's Actor is handed, or the Outlet | `routing/mount`                 |
| A page comes back scrolled where it was       | `routing/mount`                 |
| How a page or the App Shell is drawn          | `start/render`                  |
| What is built, or how `vite dev` runs         | `start/vite`                    |
| What the Service Worker keeps                 | `pwa/worker`                    |
| A story can do or expect something new        | `fake`                          |

## Why the code is as it is

The code holds no comments but the ones users read on public names. The
reasons behind it, such as an order that matters or a browser's habit, are in
the page of the layer:

- **core**: [core.md](core.md), with [data.md](data.md) and
  [replay.md](replay.md).
- **react**: [react.md](react.md).
- **routing**: [routing.md](routing.md#inside-routing).
- **start**: [start.md](start.md#inside-start).
- **pwa**: [pwa.md](pwa.md).
- **fake**: [stories.md](stories.md#inside-fake).

The larger decisions are in [adr/](adr/).
