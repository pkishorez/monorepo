---
name: kabuki-guidelines
description: The rigid folder, file, naming and import rules for every Actor in a Kabuki app in this monorepo, and the plan → build → review → verify loop each change goes through. Use before writing, moving, or reviewing code in a Kabuki app (DevTools first), before opening a PR for one, and when a reviewer or the user corrects a repeated mistake.
---

# Kabuki guidelines

An Actor folder has a fixed shape. Every name in it is given, so there is
nothing to invent. If a thing has no place below, stop and ask; do not
make a new folder or file name.

Vocabulary (Actor, Shape, Model, State, Message, Command, Worker, Operation,
Child, Capability, Input, Props, Emit) is in
[foundation/kabuki/README.md](../../../foundation/kabuki/README.md).

## Every folder is private

A folder with an `index.ts` is a **module**. Code is shared only through a
few named folders, the **doors**. A file may import:

1. **its own module**: any file in it;
2. **below it**: the `index.ts` of any module beneath it, at any depth;
3. **beside or above it**: only a door's barrel, `<door>/index.ts` or
   `<door>/<name>/index.ts`.

```
        ┌─────────── above me and beside me ───────────┐
        │  only doors: shared/ and contract/ barrels   │
        └──────────────────────┬───────────────────────┘
                               ▼
                           [ me ]          my own module: anything
                               ▼
        ┌──────────────────── below me ────────────────┐
        │  any module's barrel (its index.ts)          │
        └──────────────────────────────────────────────┘
```

| Door                                             | Holds                                           |
| ------------------------------------------------ | ----------------------------------------------- |
| `shape.ts`                                       | the Shape                                       |
| `shared/`                                        | pure logic shared down                          |
| `view/shared/`                                   | pure components shared down                     |
| `children/shared/`                               | Actors that several Actors below place          |
| `capabilities/*/contract/`                       | a Context.Service the Actor provides            |
| `services/*/contract/`                           | a Context.Service the app or a feature offers   |
| `replica/`                                       | an app's or a feature's Collections and Singles |
| `server/rpc/contract/`, `server/rpc/*/contract/` | what a feature's browser and server agree on    |
| `server/db/`                                     | a server's table, for its services' `real/`     |
| `mcp/*/contract/`                                | a server's MCP tools, for that server only      |
| `http/*/contract/`                               | a server's non-RPC routes, for that server only |
| `src/fakes/`                                     | the app's Fakes, for its Flows                  |

A door is open to everything inside the folder that holds it:
`actor-tree/shared/` is open to all of `actor-tree/`, its `view/` and its
Children alike. `monoverse lint` from
[@kestack/monoverse](../../../devtools/monoverse/README.md) checks all of
this, from the doors each Kabuki app writes out in its `monoverse.json`;
an exception there lets tests reach into what they test.

## The app

```
src/
├── actor-app/       the root Actor
├── services/        contracts every Actor in the app may use
├── replica/         the backend data several Actors read, when there is any
├── kabuki/          one folder per feature, named for it
├── fakes/           index.ts: every Fake the app runs on, and the people in them
├── world.ts         the FakeWorld: those Fakes, the Flows, and the Layer
└── tests/           flows.test.ts plays every Flow
fake/                the page of `dev:fake`: index.html and vite.config.ts
```

Nothing else sits in `src/` except the entry files, one for each way the
app runs. The fake one is `src/fake.tsx`: it draws the app on `src/world.ts`
with `fakeApp` from `@kestack/devtools-kabuki/fake-app`, and decides nothing.
Copy the shape of [Connect's Todos](../../../apps/connect/apps/todos/README.md),
the smallest one.

### Fake and real

Every Kabuki app runs two ways on a dev machine, with the scripts
[docs/scripts.md](../../../docs/scripts.md) names. Production is always
real.

| Script          | The app's Layer                                   | Reaches                                                                              |
| --------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm dev:fake` | every Service's `fake/`, in one FakeWorld         | nothing: no network, no sign-in, no account                                          |
| `pnpm dev`      | every Service's `real/`, built as production does | the dev world: the dev Auth, its own Workers run by their `pnpm dev`, real databases |

- `pnpm dev:fake` is the one to reach for, so every Service an Actor uses has
  a `fake/` beside its `real/`. A Service that only other `real/`s use
  needs none, and neither does one whose `real/` runs in the page over
  faked edges, such as an RPC client over rpc-toolkit's `net`, with the
  programs it calls running in the same FakeWorld, as Connect's UI does.
- Both show the app in DevTools.
- `dev` never reaches production, and names what it keeps on the
  machine for dev, so it never touches a copy the User runs for real.
- A package with no Actors, such as a Worker, has no fakes and no
  `dev:fake`. The
  Kabuki app that calls it has it as a Service with a `fake/`.

### Where one app ends

An app is **its own UI and its own servers**. They run for real in the page, a
server with its tables in memory. Everything else is a Fake, another app of ours
included. So every app runs, and is tested, alone.

- Where another app would show, draw a dummy that says so, and speak the
  real contract with it. Never put two apps in one world.
- **One DevTools for one app.** It never reads two apps at once.
- That a Fake acts as the real thing is a contract test. That the real ones work
  together is a Scenario.

### Fakes and Flows

Four words, and each does one job:

| Word                 | What it is                                                | Used for                                      |
| -------------------- | --------------------------------------------------------- | --------------------------------------------- |
| **Fake**             | One thing outside the app, and what it can do             | everything below                              |
| **Flow**             | What a person does, from opening the app to a story's end | tests, at once; and watching it, at any speed |
| **Component states** | One Actor, in each state it can be in                     | does it look and move right; tests too        |
| **Scenario**         | The real apps, together                                   | the main journeys, by hand                    |

How Flows are written and played is in
[docs/flows.md](../../../foundation/kabuki/docs/flows.md).

**Fakes**

- A Fake lives in `fake/`, beside the `contract/` and `real/` it stands for.
  One used by several apps lives in the package that owns the real thing.
- **Fake as far out as you can.** Only what is outside is faked, and it speaks
  the real thing's own messages. A coding agent is faked below ai-toolkit, so
  all that reads it is real.
- A control is something the outside does, in plain words: `GoAway`, `SignInAs`,
  `Answer`. Never what the app does about it. Each one stands alone, and
  does one thing.
- Few controls. Before adding one, ask whether two that exist make it together:
  that is a Step, not a control.
- A Fake answers at once, or at one pace for each small thing, set in the Fake with
  `Effect.sleep`: how its words stream, how long its work takes. Just long enough
  to see, half a second for a piece of work, never over 2 seconds, and never as a total. It never reads `Date.now()`.

**Flows**

- Each Actor worth a story has its Flows in `flows/index.ts`, in groups. The
  root's `flows/index.ts` joins them. Its Places and Steps are in files beside
  it, named for what they are about, or all in one `steps.ts` while they are few.
- **A Flow is a story** a person would tell: "Leaves while it writes, asks
  something else, and goes back to each". One for each that could break, not one
  for each screen.
- **A Flow is a plain list of Steps**, and its file holds nothing else. If it can't be
  read aloud, rename a Step or join two.
- **A Step is what a person would call one thing**, in the present tense: asking and
  reading the answer is one. Its name is short, `about` says what goes on around
  it, "It thinks first, then answers", and what it takes is a parameter.
- A Place tells the cases apart with the function the View uses, from `shared/`.
- **Say what a Step `needs`, `gives` and `ends`,** so that DevTools never offers one
  that can't happen. A Step that fails when picked lacks a fact. A fact is about
  one thing: the question in this chat, never "a question".
- A Step acts as a person does, on what is on the screen, and says what must
  then be seen.
- **A Flow holds no delay.** `Act.waitFor` waits for what is seen. Whoever wants to
  look longer plays it slower.
- **Watching is almost instant.** Every moment shows something happening. Typing takes
  1.5 seconds at most, in three parts at most, never letter by letter. Wait only
  for what really takes time, such as an animation.
- **A Step ends the same at every speed**: play a new one at 1 too, not only at Instant.
- **What goes wrong has Flows too**: it is slow, breaks, is signed out, the line
  drops, the Computer is off, and each comes back.
- A bug that was found becomes a Flow that fails without its fix.

### A new screen

One screen at a time, in this order:

1. **Name its cases**, as a pure function in the Actor's `shared/`:
   `openingStep(self)` is `'finding' | 'getting' | 'opening'` or `'away'`. The View, the
   Places of its Flows all read that one function.
2. **Agree on the list** of Flows with the user, before any code.
3. **Write its Steps and Flows, and build it with them**, watching each at 1 and at
   0.5, on a phone and on a desktop. They are its tests from then on.
4. **A Scenario** only if the journey crosses into another app.

## A feature

A feature is a part of the app with its own Actor tree, such as a DevTools
Tool. Everything that only this feature uses lives in its folder:

```
monoverse/
├── page.tsx           its Route Actor, when the app routes to it: a plain Actor around the root Actor
├── actor-monoverse/   its root Actor, in the shape below
├── services/          Effect contracts its Actors use, in the shape of capabilities/
├── replica/           the backend data its Actors read, when there is any
└── server/            its server half, when it has one
```

- The app mounts the root Actor through `actor-monoverse/index.ts`, or
  through `page.tsx` when the feature has a Route. Its Route is written in
  the app's `routes.ts` (`Router.define`, `Route.at`), and the app's
  `Router.mount` names `page.tsx`'s View with `props` from the Route's
  params, query and Static Data. The page only maps those to the root
  Actor's Input and Props, and moves the app with `Router.push(routes.…)`,
  Requiring `Navigation`; it decides nothing else, and no Actor reads the
  URL. `routes.ts` and an Actor import `Router` from
  `@kestack/kabuki/routing`, which draws nothing; a View that uses
  `Router.mount`, `Outlet`, `Link`, `useRouter` or `useBlocker` imports it
  from `@kestack/kabuki/react/routing`. See
  [routing.md](../../../foundation/kabuki/docs/routing.md).
- The app's Layer builds the feature's services from `services/*/real/`.
- The server's host imports `server/index.ts`.
- The browser half reaches the server only through its RPC contracts.
- Anything two features both use moves up to the app's `services/` or
  into a package.

### The server

Every unit of a server but `db/` is a folder with a `contract/` and a `real/`:

```
server/
├── index.ts             the host's door: the server Layer and its endpoints
├── rpc/
│   ├── contract/        door: every group merged, the RPC path, and the pure
│   │                    functions both halves run (when there is more than one group)
│   └── project/         one RpcGroup, with the RPCs of one topic
│       ├── contract/      door: the RpcGroup, its Schemas and errors
│       ├── real/          group.toLayer(…): the handlers and their helpers, free-form
│       └── tests/
├── mcp/
│   └── telemetry/       one Toolkit, the MCP tools of one topic
│       ├── contract/      door for the server: the Toolkit, its Tools' Schemas and errors
│       ├── real/          McpServer.toolkit(…) with toolkit.toLayer(…): the handlers
│       └── tests/
├── http/
│   └── otlp/            one HttpApi group, for routes that are not RPC
│       ├── contract/      door for the server: the endpoints and their Schemas
│       ├── real/          the handlers Layer
│       └── tests/
├── db/                  door: the server's one table and every entity in it
│   ├── index.ts           the table, its records, and the table's service type
│   ├── table.ts           StdTable.define(…) with its indexes, each entity on it, and StdTable.make(…) of them all
│   ├── <entity>.ts        one per entity: its record, with its history
│   └── tests/             the table safe to ship, each record readable at every version
├── services/
│   └── snapshots/       one Context.Service the handlers share, in the shape of capabilities/
└── tests/               the server end to end
```

- Only a service's `real/` reads or writes an entity; a handler goes
  through the service, and the browser half never imports `db/`. The
  door is open to the whole feature, so review checks this, not lint. `server/index.ts` builds the table's Layer once
  and gives it to every service.
- A handler's helpers live in its group's `real/`. What several groups need
  and does IO becomes a `services/<name>/`; what both halves run and is
  pure goes in `rpc/contract/`.
- An RPC or MCP contract imports only packages, its own files and RPC
  contracts. Inside a `real/`, sub-folders have no `index.ts`: a `real/` is
  one module.
- `server/index.ts` merges every group's and Toolkit's `real/` and every
  service's `real/`, so a Toolkit's handlers share the services the routes
  use. The host serves the one MCP endpoint every Toolkit registers on.
- A server Service is keyed `'<Root>/server/<Name>'`: `'Monoverse/server/Snapshots'`.
- A server that runs a Runtime changes it only through Operations. A
  handler reaches the Instance, `runtime.root`, `runtime.at(address)` or
  `instance.child(slot, key)` for one of `each`, and asks it:
  `yield* chat.operations.prompt(args)`. The Operation `send`s and waits
  `until`; the handler never writes a row the Actor owns. See
  [State has one owner](#state-has-one-owner).

`services/` and `capabilities/` are Effect contexts: a `Context.Service`
and the Layers that implement it. `rpc/` and `http/` are a wire format:
what crosses the network, and the handlers behind it; so is `mcp/`. Never mix the two.

## One Actor

An Actor reads top to bottom: `shape.ts` says what it is, `actor.tsx` says
everything it does. Open those two and nothing else to know it.

```
actor-folder-viewer/
├── index.ts        FolderViewer, FolderViewerView, what its parent reads, and a few types
├── shape.ts        door: Actor.define, every Schema, the types other files name
├── actor.tsx       init, every Update, when each Worker runs, Children, build, and the View
├── effects.ts      the Effects its Workers, Commands and Operations run
├── shared/         door: pure logic that a second file reads
│   ├── index.ts
│   └── …             free-form, such as selectors.ts
├── view/
│   ├── index.ts      exports the body, nothing else
│   ├── view.tsx      the body: one pure component that lays out the Actor and its Children's slots
│   ├── shared/       door: pure components its descendants may use
│   └── …             free-form, one component per file
├── capabilities/
│   └── selection/    one folder per contract it Provides
│       ├── contract/   door: one Context.Service, Selection; absent when a package owns it
│       ├── real/       the Layer built from the Actor's self
│       └── …           fake/ and any other implementation, free-form, all optional
├── children/
│   ├── actor-file-viewer/   a Child only this Actor places, in the same shape
│   └── shared/              door: Actors that several Actors below this one place
├── flows/          index.ts: its Flows in groups; beside it, their Places and Steps
└── tests/          named for what they test: logic.test.ts (its Stories), view.test.tsx
```

Only `index.ts`, `shape.ts` and `actor.ts` (`actor.tsx` with a View) are
required. The rest appear when needed. `services/` has the same shape as
`capabilities/`, in the app and in a feature alike.

`shape.ts` is its own file because `view/`, `capabilities/` and
`effects.ts` name the Shape's types, and `actor.tsx` imports them: a Shape
inside `actor.tsx` would close an import cycle.

### `actor.tsx`

Everything the Actor does is written inline in `build`, in this order:

```tsx
export const Server = ServerShape.build({
  init: (input) => ({
    model: { ...input, tries: 0 },
    state: { _tag: 'Starting' },
  }),
  on: {
    Told: ({ told }, { model }) => ({ model: { told, tries: 0 } }),
  },
  workers: {
    tunnel: {
      each: ({ model, state }) =>
        state._tag === 'Connecting' || state._tag === 'Online'
          ? [`${model.tunnel}`]
          : [],
      run: openTunnel,
    },
  },
  states: {
    Starting: {
      on: {
        CloudReached: ({ part }, { model }) => ({
          model: { cloud: part },
          state: { _tag: 'Connecting' },
        }),
        CloudNotReached: (_, { model }) => ({
          model: { tries: model.tries + 1 },
        }),
      },
      workers: {
        cloud: { each: ({ model }) => [`${model.tries}`], run: meetCloud },
      },
    },
    Connecting: {
      on: {
        TunnelOpened: ({ address }) => ({ state: { _tag: 'Online', address } }),
      },
    },
    Online: {},
  },
});

export const ServerView = View.make(Server, (self) => <Body {...self} />);
```

- **Each Message is written once, where it acts.** A Message that does the
  same in every State goes in the top-level `on`. Any other is written out
  in full in each State's block that handles it, even when that repeats a
  line. Never spread a set of handlers into a block (`...toldCloud`), and
  never write a top-level handler that checks the State. "Every State"
  includes the ones it should never arrive in: Connect's `StopAsked` moves
  to Stopping only once the Server has started, so it is written in each
  State after Starting, and `Story.check` fails it at the top.
- **Each Worker is written where it runs.** A Worker that runs in one State
  goes in that State's block. One that runs in more than one State goes at
  the top, once, and its `each` names those States.
- **`each` is inline; `run` is a name.** When a Worker runs is logic and
  stays in `build`. What it does, the Effect that waits and calls a
  Service and sends a Message, is in `effects.ts`, unless it is one line.
  Commands and Operations follow the same split.
- **No helper for one use.** Inline what is used once, and any one-liner.
  When two handlers share a real decision, first ask whether they are one
  Message with a field. If they truly differ, write one small named
  function above `build`, never in another file.
- **Inline parts need no types.** `build` types everything written inside
  it. Type only what lives outside it, from the Shape:

| Part outside `build`         | Type                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------- |
| a Worker's or Command's run  | `(self: SelfOf<typeof FolderViewerShape>) => Effect`                             |
| an Operation's answer        | `{ … } satisfies OperationsOf<typeof FolderViewerShape>`                         |
| a function in `shared/`      | `InstanceOf<typeof FolderViewerShape>`, or `InstanceOf<…, 'Open'>` for one State |
| a Capability's `real/` Layer | `(self: SelfOf<typeof FolderViewerShape>) => Layer`                              |
| the body's props             | `ViewPropsOf<typeof FolderViewerShape> & { fileViewer: ReactNode }`              |

`ViewPropsOf` comes from `@kestack/kabuki/react/types`; the others come
from `@kestack/kabuki/types`. `shape.ts` names a type only when another
file needs it, such as the State union or a literal. A Child never names
its parent's Shape: what it needs from its parent comes as Input or Props.

**Logic lives in the Actor; only what is purely visual lives in the View.** If a
Flow or an agent would need to know it, it is the Actor's: which step
the sign-in is at, whether a retry is due. If it changes nothing but how
something is drawn, it is the View's: how far a drawer is pulled, a hover, an
animation, how long words stay up so they can be read. When a View waits on a timer to decide what to show, that is logic
in the wrong place.

**If you would give it a name as a state, the Actor owns it.** What is open, such as a
dropdown or a drawer, which tab is picked, whether text is opened up, whether someone is
typing: each is in the Model, changed by a Message, so that a Flow, an agent and component
states can all reach it. The View keeps a hover, a press, how far a drag is, a scroll, the
caret, a size it measured and an animation under way. A dropdown is an `isOpen` in the Actor
that shows it, and a Child only when it has logic of its own. Review checks this; lint does
not.

The View only passes data through: anything it computes or branches on,
other than the `self._tag === '…'` check that gives a Child's slot or
`null`, is a function in `shared/`. The View gives the body each Child's
View as a slot; the body in
`view/view.tsx` does the orchestration, what shows where and when, and
never imports a Child. A figure the parent shows from a Child's data is
read with `useChild(self.children.feed, listedCount)`: the selector belongs
to the Child, exported from its `index.ts`, and returns a plain value so
the View redraws only when it changes.

When `actor.tsx` passes about 400 lines, the Actor does too much: give a
part of it to a Child. `effects.ts` that grows becomes `effects/`, whose
`index.ts` exports what the file did.

### Where a thing goes

| Thing                                       | Place                                                           |
| ------------------------------------------- | --------------------------------------------------------------- |
| A sub-Schema, a type, a query only it reads | `shape.ts`                                                      |
| A constant                                  | the one file that uses it; used by two, `shape.ts`              |
| An error                                    | a contract; inside an Actor a failure becomes a Message         |
| An Update, `init`, a Worker's `each`        | inline in `build`                                               |
| A Worker's, Command's or Operation's Effect | `effects.ts`, or inline when it is one line                     |
| What `view/` reads of the data              | `shared/`                                                       |
| A Capability's implementation               | `capabilities/<name>/real/`                                     |
| Pure logic or a component used further down | `shared/` or `view/shared/` of the lowest Actor above its users |
| An Actor several Actors place               | `children/shared/` of the lowest Actor above all of them        |
| What a feature's browser and server share   | the RPC group's `contract/`, or `server/rpc/contract/`          |
| The app's component library                 | the root Actor's `view/shared/`                                 |

Put a thing in a door only when it has a second user, never in case one
turns up, and move it back when a user goes. A door item is small and
generic: if it speaks one user's words, it belongs to that user. Never
split a file only to make it smaller, and never make a file for one line.

## Rules

`monoverse lint` checks rules 2 and 3. `vp lint` checks the first half of
4, refusing `react` in `shape.ts`, `effects.ts` and `shared/`, and rule 8 with `monoverse/no-comments`.
The rest are for review.

1. **Closed folders.** Each folder holds only its listed names. Only the
   inside of `view/` and `shared/`, and the implementations beside a
   `contract/`, are free-form.
2. **Every folder is private.** Imports follow the three cases at the top:
   own module, any barrel below, a door beside or above. `flows/` may
   also import its own Actor's `index.ts`, and the `flows/` of any Actor below
   it.
3. **Contracts are contexts.** A `capabilities/*/contract/` or
   `services/*/contract/` exports one `Context.Service` as a value, named
   for its folder (`selection/` → `Selection`), the errors it fails with
   as values, and everything else as types. Every `services/<name>/` has
   its `contract/`. A Capability is keyed
   `'FolderViewer/capability/Selection'`; a Service `'<Root>/service/<Name>'`,
   where `<Root>` is the root Actor beside its `services/`:
   `'Kabuki/service/Sessions'`.
4. **Pure stays pure.** `shape.ts`, `effects.ts` and `shared/` import no
   React, and `actor.tsx` imports it only for its View. `view/` reads data
   only through `shape.ts` and `shared/`.
5. **Names follow the folder.** `actor-folder-viewer` →
   `Actor.define('FolderViewer')` → `FolderViewerShape`, `FolderViewer`,
   `FolderViewerView`. Messages and Emits are past tense, States are
   nouns, Commands are lowercase verbs. No `Live` on an Actor. A
   Message a person sends through the View carries a `description`
   (`Schema.Struct({…}).annotate({ description })`): one sentence on what
   it does and what its payload cannot say. Give it a `title`
   too, a few words that start with a verb: the button DevTools draws. One the app sends itself has
   none: DevTools' MCP tools show an agent only the described ones.
6. **Three Children.** An Actor places at most three cohesive Children. A
   fourth needs a written reason. Independent ones, like the Route Actors
   under one Route, may be more. A Child in `children/shared/` counts for each Actor that places
   it.
7. **Implementations stay home.** A Capability's `real/` is imported only
   by its `actor.tsx`; a Service's only by the app's Layer, or a server
   Service's by `server/index.ts`; a group's or a Toolkit's `real/`
   only by `server/index.ts`. A `fake/` is imported only by `src/fakes/` and
   by tests; Flows take their Fakes from `src/fakes/`.
8. **No comments.** If code needs a comment to be understood, change the
   code: a name, a type, a function, a test. A limit the code cannot show,
   one set by a browser, a library or a protocol, goes in the package's
   `docs/`. The only comments are the ones tools read:
   `// oxlint-disable-next-line <rule> -- <reason>`,
   `// @ts-expect-error <reason>`, `/// <reference … />` and bundler hints
   such as `/* @vite-ignore */`. Why, and every other lint rule, is in
   [docs/lint-rules.md](../../../devtools/monoverse/docs/lint-rules.md).

## State has one owner

Everything that changes over time belongs to one Actor, and only that
Actor changes it. The rest of the app asks it. Review checks every rule
here; lint does not.

1. **One writer.** Every piece of state that changes over time, a row, a
   status column, a `Ref`, a `Map`, a file, has exactly one owning Actor.
   A service's `real/` keeps no `Ref`, `SubscriptionRef`, `Map` or
   module-level `let` of lifecycle; only caches of data that never
   changes, named `*Cache`.
2. **Lifecycle is States.** No `starting`, `pending`, `busy` or `closing`
   flag in a Model. A stored status mirrors one Actor's State, and only
   that Actor's Command or Worker writes it.
3. **Handlers send, they never write.** RPC, MCP and HTTP handlers and CLI
   commands change state only through an Operation, which `send`s and
   then waits `until`, bounded with `Effect.timeout`. They read only
   through `data`, a Replica read or `runtime.changes`.
4. **Workers report, Updates decide.** A Worker ends by sending one
   past-tense Message and never writes a status. Its body is wrapped so a
   defect becomes `…Failed`; no Instance stays `Running`. A Worker past
   about 80 lines needs a written reason, else it becomes a Child Actor.
5. **No check-then-act across an await.** A read-modify-write on storage
   happens only inside the owning Actor, or as one atomic update computed
   from `current`.
6. **Say how it comes back.** An Actor whose state outlives the process
   has a `Recovering` State that loads its rows and sends `Recovered`,
   with Stories for "crashed while Running" and "a message arrives while
   Ending".
7. **Reads are cached.** What was shown once shows at once next time, and
   is refreshed behind it:
   - Rows are a Collection (`Replica.collection`,
     `@kestack/replica-toolkit`), read through a `Replica.query`: its
     `.data` in the Shape's `data` and `.read(…)` in the build. The
     Storage keeps them on the device, so a query shows them before any
     request and the Collection's sync fetches behind it. See
     [the replica-toolkit usage](../../../foundation/toolkits/replica-toolkit/usage.md).
   - A plain request and answer, with no table, is a Replica Single
     (`Replica.single`) read through `data`,
     never a fetch per mount or per Worker start. It shows an answer it
     holds and fetches a stale one behind it; give it a `group`, a
     `staleTime`, and `persist: false` when it should not outlive a
     reload. See
     [the replica-toolkit usage](../../../foundation/toolkits/replica-toolkit/usage.md#4-singles--one-value-per-key).
   - Groups, Collections, Singles, and the queries and mutations several
     Actors use are defined in `replica/`, at the app's or the feature's
     root. It may read `services/*/contract`, never React, an Actor or a
     storage: the entry file picks the storage. A query one Actor reads
     stays in that Actor's `shape.ts`.
   - What every visitor sees the same until the next deploy is a Route's
     Static Data, made by `static.server.ts` and handed to the Route's
     Actor as Props: see [start.md](../../../foundation/kabuki/docs/start.md).
   - Loading shows only for `Pending`, the first load ever, as a
     `Skeleton` (`@kestack/web-platform/ui/components/skeleton`) shaped
     like the content.
     `Success` with `fetching` or `stale`, and `Failure` with a `value`,
     draw the value: never a spinner in place of what is known.

Where Kabuki does not fit, such as Cloud's per-request Worker isolates,
the same rules hold through atomic updates computed from `current`.

The review checks, one per rule:

1. A `real/` holding a `Ref`, `SubscriptionRef`, `Map` or `let` that
   changes, not named `*Cache`; or a table, row or file written from two
   places.
2. A boolean or string flag in a Model that names a phase; a status
   column written outside its Actor.
3. A handler or CLI command that writes a store, a `Ref` or a row, or
   `send`s and then polls; an `until` with no bound in a handler.
4. A Worker that writes a status, ends without a Message, or lets a
   defect escape; a Worker over 80 lines with no reason given.
5. A `get` then `set` on storage with an `await` or `yield*` between,
   outside the owning Actor; an atomic update that ignores `current`.
6. An Actor with stored state and no `Recovering` State, or without the
   two Stories.
7. A fetch in a Worker or Command whose answer is put in the Model for a
   View to show; table rows read by a request instead of a Replica; a
   spinner or `Loading…` drawn for anything but `Pending`.

## Tests

Every test fits one slot, by the kind of code it tests. How each is
written is in
[testing.md](../../../foundation/kabuki/docs/testing.md). Review checks
every rule here.

| What is tested          | Tool                     | File                                          |
| ----------------------- | ------------------------ | --------------------------------------------- |
| An Actor's logic        | `Story`                  | `actor-*/tests/logic.test.ts`                 |
| What a person does      | `Flow`                   | `flows/`, played by `src/tests/flows.test.ts` |
| A Service's Fake        | a contract test          | `services/<name>/tests/contract.test.ts`      |
| A server's RPC handlers | a real client and server | `rpc/<group>/tests/`, beside the group        |
| The whole real program  | Scenarios                | the Scenarios folders `workbench.ts` names    |

An RPC group's tests live beside it, in `rpc/<group>/tests/`: under
`server/` in a feature with a server half, and at `src/rpc/` in a server
package, such as Connect's launcher.

1. **Every Actor with more than one State has `tests/logic.test.ts`**:
   a `Story.make` test for each State and each failure, an `invariant`
   run with `Story.check`, and `Story.explore` with the rules for the
   order of events. Aim for `closed: true`; when it cannot close, the
   test's name says why.
2. **A Message field the code decides on carries `examples`** on its
   Schema, unless it is a Literal or a boolean, so `explore` can try it.
3. **A Flow acts as a person does.** It clicks and types what a person
   would, with `Act.click` and `Act.type`, and checks the screen with
   `see`.
4. **Every Fake can succeed, fail and take its time**, each by a control.
5. **Every Service with a `fake/` has a contract test**, written against
   its `contract/` and run on the Fake. A Fake that disagrees with its
   `real/` is fixed, not the test.
   Start with the main calls, and add what each bug teaches.
6. **A bug found in production gets a Story or a Flow** that fails
   without its fix.

The review checks, one per rule:

1. An Actor with more than one State and no `tests/logic.test.ts`; a
   State or failure with no Story test; no `invariant` or no `explore`;
   an `explore` that is not closed with no reason in the test's name.
2. A non-Literal Message field an Update branches on, with no
   `examples`.
3. A Flow that can't be read aloud, or a
   Step that needs something and does not say so; two Flows that prove the
   same thing.
4. A Fake with no control to fail; or a single wait in one over 2 seconds.
5. A Service with a `fake/` and no `tests/contract.test.ts`; a check
   changed to match the Fake when `real/` does otherwise.
6. A fix for a production bug with no Story or Flow that fails without
   it.

## The loop

1. **Plan.** Place the work in the tree first: the Actor it extends, or
   the new `actor-*` folder it needs. Mark each piece as a Command, a
   Worker, or an Actor, the smallest that fits.
2. **Build.** Follow this file. Give every new State and failure a Story
   test, and a Flow where a person sees it.
   Get lint, types and tests green before you stop. Never silence a check
   to pass it.
3. **Review.** A fresh subagent, given this skill and the diff (not your
   summary), audits each changed Actor folder, then each of its Children
   the same way, and reports in the format below.
4. **Verify.** Run the app with `pnpm dev:fake`, open it in the browser with
   DevTools running, play each new Flow with `flows_test`, and use the change
   as a user would. Write what you did and saw in the PR's
   `## Verification`.

When a mistake repeats, make a check catch it, in
[@kestack/monoverse](../../../devtools/monoverse/README.md), then shorten this file.

## Review output

```markdown
## kabuki-guidelines review: <what was reviewed>

**Verdict**: clean | <n> to fix

1. **Rule <n>** — `<file:line>`: <what breaks it, in one line>.
   Fix: <the smallest change that follows the rule>.
```
