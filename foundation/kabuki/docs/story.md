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
`query` fetched what it shows. If a server drew the page first, `start` did
that, and the browser carried on from it.

## The layers

Kabuki is a stack of layers. The [README](../README.md) calls the five an app
takes its Parts.

```text
start      runs the app on a server and in the browser
routing    gives each page a URL, and loads its data
react      draws the app
query      fetches and remembers data
core       runs the app: parts, messages, snapshots

fake       pretend worlds, for stories and tests
```

Each uses only the ones below it:

- **core** uses none. An app runs with no screen, in a test or on a server.
- **query** uses core. Fetching and keeping data needs no screen.
- **react** uses core. It only draws, so it never knows where data came from.
- **routing** uses all three. A page is a part of the app, drawn by React,
  and its data is a query.
- **start** uses all four. It serves what the others make.
- **fake** uses core alone, and no layer uses it, so an app that does not ask
  for it never carries it.

So you can read one layer knowing only those below it, and an app takes only
as many as it needs.

## Inside each layer

```text
start
  app                  what an app writes, and all the server and browser share
    protocol           what the server and the browser agree on
  server               draws a page, and answers for its data
  client               carries on in the browser from what the server drew
  vite                 the plugin that builds both sides
  platform             the hosts Start runs on
    contract           what a host must fill in
    cloudflare, nitro  one host each
  contract             what the build tells the server
routing
  page                 what a page is, and how its data loads
    route              paths and URLs, as plain data
  router               puts the pages above into one app that moves
    actor              holds where the app is, and every move
      adapter          where the URL lives: the browser, or TanStack Router
    scroll             puts the scroll back after a move
    contract           what a router's definition says
react                  the app, its one running copy, and how a part is drawn
  draw                 draws one part, its children, and a view loaded late
query                  a query, the cache that keeps it, and a mutation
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

A front page also keeps an app small. routing's leaves out the TanStack Router
adapter, which only an app that asks for it loads. The Vite plugin reads
`platform` and `contract` and never `app`, so building an app does not load
React.

## The doors

A part uses only the parts below it. These are used from beside, so each is a
door, named in [monoverse.json](../monoverse.json).

Between the layers:

- **core**, **react**, **query** and **routing**: the layers above are built
  on them.

Inside core:

- **actor**: the snapshot is of parts and the runtime runs them, so both
  read what a part is.
- **snapshot**: a part, its path and the log entries are plain data, and the
  live parts the runtime runs are built on them.

Inside routing:

- **page**: the router moves between pages, and a page never knows the router.

Inside start:

- **app**: the server draws it and the browser carries on from it.
- **platform**: the plugin builds for one, and the server runs on it.

A `contract` folder is a door to everything beside it, and so is `shared`.
There are no exceptions.

## Where a change goes

| A change like this                               | goes here                       |
| ------------------------------------------------ | ------------------------------- |
| A part can say something new about itself        | `core/actor`                    |
| What one message does to a part                  | `core/runtime/instance`         |
| When work starts, stops or fails                 | `core/runtime/instance/effects` |
| Saving an app, or replaying its messages         | `core/snapshot`, `core/runtime` |
| When a part is drawn again                       | `react`                         |
| How long fetched data stays fresh                | `query`                         |
| A page can say something new                     | `routing/page`                  |
| How a path or its query is written               | `routing/page/route`            |
| Back, forward, or a redirect                     | `routing/router/actor`          |
| Another place for the URL to live                | `routing/router/actor/adapter`  |
| A page comes back scrolled where it was          | `routing/router/scroll`         |
| What the server sends, and for how long it keeps | `start/server`                  |
| What the browser and server say to each other    | `start/app/protocol`            |
| Another host to run on                           | a folder in `start/platform`    |
| What is built, or how `vite dev` runs            | `start/vite`                    |
| A story can do or expect something new           | `fake`                          |

## Why the code is as it is

The code holds no comments but the ones users read on public names. The
reasons behind it, such as an order that matters or a browser's habit, are in
the page of the layer:

- **core**: [core.md](core.md), with [data.md](data.md) and
  [replay.md](replay.md).
- **query**: [query.md](query.md#inside-query).
- **react**: [react.md](react.md).
- **routing**: [routing.md](routing.md#inside-routing).
- **start**: [start.md](start.md#inside-start).
- **fake**: [stories.md](stories.md#inside-fake).

The larger decisions are in [adr/](adr/).
