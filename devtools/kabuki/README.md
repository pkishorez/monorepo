# @kestack/devtools-kabuki

DevTools for Kabuki apps: a Panel over the running app with its Scenes, its fake world, its Actors and what each can do now, and the same for an app open elsewhere, through the DevTools Server

## Big picture

A [Kabuki](../../foundation/kabuki/README.md) app keeps no History: its
Runtime tells whoever subscribes each entry it plays. This package's
Recorder keeps it, one per app from the moment the app mounts: the Snapshot
it started from and each entry after, in one line, folding the oldest into
its start past a window of 500. Only the tab the app runs in has the
Actors' code to replay them, so the tab answers for itself. Everything a DevTools panel
asks of a running app is thirteen calls behind one Service, `KabukiSession`:
the app's tree of Actors, what one can do now, a box around it on the page,
Sending it a Message; the app's Fakes, running a control on one, its Scenes,
playing one, and starting everything over; whether DevTools sees the app; and,
for an agent, the History, one Step and one Instance whole. The
tab reads Kabuki only
through its public surface: the Blueprint, the Runtime's entries,
Workers and Paths, and `Snapshot.replay` for the Snapshot after any entry.

The calls are answered two ways. In the page, `KabukiSession` is built
straight on the app and its FakeWorld, with nothing serialized and no
server. Through DevTools, the app dials the DevTools Server and serves the
same calls over that socket, and DevTools passes each call from its own
page or CLI to the tab over the same RPC group. Why the app serves and
DevTools asks is in
[ADR 0001](./docs/adr/0001-the-app-serves-devtools-calls.md).

The Panel is a Kabuki app of its own that reads and moves the app only
through `KabukiSession`. What it shows and how it moves is in
[docs/drawer.md](./docs/drawer.md). How the code is split, and where a
change goes, is in [docs/story.md](./docs/story.md).

The package has two doors. `./app` is for the app: `connect`, an
Attachment that dials DevTools, and the Panel over the app or placed in its
page. `./devtools` is for the DevTools app and Server: the Panel's Actor to
place as a Child, the routes, `remote` for one live Kabuki Session, `recorderOf` for an app's Recorder,
the live list, and the Schemas and errors of the calls. The Fakes are
[`@kestack/kabuki/fake`](../../foundation/kabuki/README.md)'s: a FakeWorld
given to `connect` is shown and driven through `world` and `control`, and
its [Scenes](../../foundation/kabuki/docs/scenes.md) listed and played
through `scenes` and `play`. The words used here (Kabuki Session,
Environment, the calls, Shape, Scene, Attachment, Panel, Inside, World, Embedded) are defined in [CONTEXT.md](./CONTEXT.md).

## Install

```sh
pnpm add @kestack/devtools-kabuki
```

Peer dependencies:

- `@kestack/kabuki`: the app whose entries, Snapshots and FakeWorld are answered.
- `effect` (`^4.1.5`): the calls are Effects and Streams, served as an
  Effect RPC group with Effect's socket protocol.
- `@kestack/web-platform`, `react`, `react-dom`: what the Panel is drawn
  with. Import `./styles.css` after the Web Platform's in the app's Tailwind.

## Exports

### `@kestack/devtools-kabuki/app`

The app's side.

| Export           | What it does                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connect`        | An Attachment that connects the app to the DevTools Server as a Kabuki Session and answers its calls there, with its FakeWorld when given one, or a function that loads it. |
| `KabukiDevtools` | The app, with the DevTools Panel over it, its code loaded apart from the app's; nothing until it is given a running app, and nothing in a page DevTools embeds.             |
| `KabukiPanel`    | The same Panel inline, drawn where it is put, such as under a demo.                                                                                                         |

### `@kestack/devtools-kabuki/devtools`

The DevTools side: its Server's routes, and the calls of any live Kabuki
Session through it. It needs only `effect`, so its clients run in a browser
too.

| Export                  | What it does                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Devtools`              | The Panel's root Actor, to place as a Child with a `KabukiSession` and a `Page` Provided, as DevTools does with `remote`. Its Input's `tab` is `scenes`, `world`, `inside` or `remote`. |
| `DevtoolsView`          | Its View, to draw where its Child is placed.                                                                                                                                            |
| `Page`                  | The Service that keeps the Panel's size and tab; one that keeps nothing will do where nothing is kept.                                                                                  |
| `DEVTOOLS_BUTTON`       | The attribute on the button that opens the Panel, so a picture of the app can leave it out.                                                                                             |
| `askingFor`             | A page's address with the Kabuki Session name to ask for; with `{ embedded: true }` it also carries `kabuki-embedded=1`, so the app draws no Panel of its own.                          |
| `recorderOf`            | An app's Recorder: its entries, and Seeking and Forking through them.                                                                                                                   |
| `KabukiSession`         | The Service of one Kabuki Session's calls: `outline`, `actions`, `mark`, `send`, `world`, `control`, `startOver`, `scenes`, `play`, `link`, `history`, `step`, `look`.                  |
| `remote`                | The `KabukiSession` Layer of one live Kabuki Session, by name, through a DevTools Server's `/kabuki/session/:name`.                                                                     |
| `dialSessions`          | A client of the live Kabuki Sessions, `list` and `watch`, through a DevTools Server's `/kabuki/sessions`.                                                                               |
| `kabukiRoutes`          | The Layer of routes a DevTools Server mounts on its HttpRouter: `/kabuki/connect`, `/kabuki/sessions`, `/kabuki/session/:name`, and the `kabuki_*` MCP tools.                           |
| `CONNECT_PATH`          | The DevTools Server path a Kabuki Session dials, `/kabuki/connect`.                                                                                                                     |
| `KabukiSessionSummary`  | The Schema of a live Kabuki Session as listed: name, app, Environment, page, origin, when it connected, and when it left, or `null`.                                                    |
| `KabukiSessionNotFound` | The error for a name no live Kabuki Session has; lists those that are.                                                                                                                  |
| `StepNotFound`          | The error for a Step no longer kept; says the oldest and newest kept.                                                                                                                   |
| `InstanceNotFound`      | The error for a Path no Instance has; lists the Instances there are.                                                                                                                    |
| `MessageRefused`        | The error for a Message its Instance's Actor does not take, or its Schema refuses; says why.                                                                                            |
| `Previewing`            | The error for a Message Sent while the app Previews a past Step: go back to now to send.                                                                                                |
| `ControlRefused`        | The error for a control the FakeWorld would not run: no FakeWorld, no such Fake or control, a payload refused, or its own reason.                                                       |
| `SceneRefused`          | The error for a Scene `play` cannot play: no FakeWorld, no Scenes, or no Scene with the id.                                                                                             |

### `@kestack/devtools-kabuki/styles.css`

| Export       | What it does                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------- |
| `styles.css` | The Panel's few colours, and a Tailwind `@source` for its classes, to `@import` after the Web Platform's stylesheet. |

## Usage

### Open DevTools over an app, and connect it to DevTools

Wrap the app in `KabukiDevtools`: its button in the corner, or Ctrl+/, opens
the Panel, answered in the page. Attach `connect` to the app as well, and
each time Kabuki starts it in a browser it dials DevTools and answers its
calls there until the app stops. Given the app's FakeWorld, both show each
Fake, run its controls and play its Scenes.

```tsx
import type { ReactNode } from 'react';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import { KabukiDevtools, connect } from '@kestack/devtools-kabuki/app';

const world = FakeWorld.make([newBuild, computers]);

export function Devtools({ children }: { readonly children: ReactNode }) {
  return (
    <KabukiDevtools
      runtime={Start.useRuntime()}
      world={world}
      storageKey="shop:devtools"
    >
      {children}
    </KabukiDevtools>
  );
}

export default Start.app({
  routed: App,
  name: 'shop',
  ...document({ theme: Theme, around: (app) => <Devtools>{app}</Devtools> }),
  layer: world.layer,
  attach: [connect({ world, environment: 'staging' })],
});
```

How it works:

- The Panel is its own Kabuki app, one per app, and nothing of it is in the
  app's. `KabukiPanel` is the same, inline, to place anywhere.
- In a page whose address carries `kabuki-embedded=1`, as `askingFor(page,
  name, { embedded: true })` makes for DevTools, `KabukiDevtools` draws no
  Panel; `connect` still dials DevTools.
- A Message shows as an action when it has a `description`, under its `title`
  when it has one. Write the `title` as a verb: "Start an app".
- The box around an Actor is drawn where its View put its `root`.
- `world` may be a function that loads the FakeWorld, such as
  `() => import('./fake.ts').then((fake) => fake.world)` behind a check
  that the app runs its fakes, so a build that never does carries none of
  them.
- With no `url`, `connect` dials `/__devtools` on the page's own origin, whose
  `/kabuki/connect` the Web Platform's `app()` pipes to the DevTools Server
  under `vite dev`, so a tunnel to the app reaches DevTools too. An app DevTools itself
  serves, a Fake App, reaches it there as well. Elsewhere,
  give the whole URL: `connect({ url: 'wss://devtools.example.com' })`.
- DevTools lists it under its app, then its Environment: `environment`
  when given, else the page's host, else `default`.
- The name asked for is the page's `?kabuki-session`, else `name`, else the
  one this tab used before, else a readable one such as `quiet-otter`.
  DevTools answers the final one, `quiet-otter-2` on a clash, and the tab
  dials with it from then on, while keeping the one it asked for.
- While DevTools is down or restarting the app dials again, from half a
  second up to every ten seconds. Nothing reaches the app: with no
  WebSocket, as on a server, it does nothing.

### Call a live Kabuki Session through DevTools

`remote` gives the `KabukiSession` of one live Kabuki Session by name, the
same calls the page answers. This is lifted from the test that
connects an app through a real DevTools Server socket.

```ts
import { Effect, Stream } from 'effect';
import {
  KabukiSession,
  dialSessions,
  remote,
} from '@kestack/devtools-kabuki/devtools';

const origin = 'http://127.0.0.1:14400';

const program = Effect.gen(function* () {
  const session = yield* KabukiSession;
  const told = yield* session.history({}).pipe(Stream.runHead);
  const { tree, message, changes } = yield* session.step({ at: 'start' });
  const diary = yield* session.look({ address: 'Diary' });
  yield* session.send({
    to: 'Diary',
    message: {
      _tag: 'Wrote',
      note: { at: '2026-11-25T00:00:00.000Z', text: 'second' },
    },
  });
  yield* session.control({
    fake: 'lights',
    control: 'Switched',
    payload: { on: true },
  });
  const scenes = yield* session.scenes();
  const report = yield* session.play({ id: scenes[0]!.id });
}).pipe(Effect.provide(remote(origin, 'diary')));

const live = Effect.flatMap(dialSessions(origin), (sessions) =>
  sessions.list(),
);
```

How it works:

- `history({ from })` streams, at once and after every change, `now` (the
  Head, the Step the app Previews or `null`, running or stopped, the last
  failure, the page's URL), an `epoch`, the entries the caller has not been
  sent, and `roots`, the entry the History's start is followed by. An entry
  is light: its id, parent (the entry before it), Path, tag, Source, Time,
  outcome, and whether it changed anything. Without `from`, or in another
  epoch, the first batch is every entry kept; `from: { epoch, after }`
  carries on after an id. A batch in a new epoch replaces what the caller
  holds; once the History is Compacted, it keeps only what grows from
  `roots`.
- `step({ at })` is one Step (absent: the Head; `'start'`: the History's
  start): the tree of Instances, each with its Path, Actor, slot, key,
  State tag, the Workers it wants and what it Provides; the Message played,
  encoded and trimmed, with its Commands, `null` at the start; and its
  Change, per Instance, encoded and trimmed. At the Head it also gives the
  Work report: each live Instance's Workers, running Commands and Provides,
  the app's Layer, the latest failures, and whether the app is Settled.
- `look({ at, address })` is one Instance at a Step, whole: its State's data
  and Model, Props, encoded and not trimmed, its Actor's description and
  States, the Workers it wants, live only at the Head, what it Provides, and
  the Messages it takes, each with a Shape of its payload, from its State or
  always. A Path it does not have fails with `InstanceNotFound`.
- `outline()` streams the tree of live Instances, each with its Path, Actor,
  slot, key, State tag, whether it works now and whether it is drawn.
  `actions({ address })` streams the described Messages of one, each with its
  title, a Shape of its payload, whether its State takes it, and, when not
  every State takes it, `states`: those that do. `mark({ address })`
  draws the box around it on the page for as long as it is listened to.
- `startOver()` begins the app and its Fakes again. `link()` streams whether
  DevTools sees the app, the name it gave it and its page there.
- `send({ to, message })` decodes the Message by its Actor's Schema and Sends
  it from `{ kind: 'outside', name: 'devtools' }`. It answers what Kabuki's
  send did (`handled`, `ignored`, `queued`, `refused`), or fails with
  `InstanceNotFound`, `MessageRefused` or `Previewing`.
- `world()` streams each Fake of the FakeWorld: its name, a Shape of its
  state, its state now and as it began, encoded, and its controls with a Shape of each payload;
  none without a FakeWorld. `control` runs `world.control` and answers
  `'done'`, or `ControlRefused` with the reason.
- `scenes()` lists the FakeWorld's app Scenes depth first, each with its id,
  name, depth, parent, Actor and kind; none without a FakeWorld or Scenes.
  Isolated Scenes are left out: one Actor mounted alone, without the app
  around it, plays only headless, in a test. `play({ id })` plays the path to
  one, the app opened anew on a world built again, a new Runtime and History,
  and answers the Report: each Scene on the path, each step, and the first
  failure. It fails with `SceneRefused` when there is no FakeWorld, no Scenes,
  no Scene with the id, or the id is of an isolated Scene. After it, the app is
  whoever's to drive.
- A call made before the app has its Runtime waits for it. A Step no longer
  kept fails with `StepNotFound`, naming the oldest and newest kept.
- Every call can also fail with `RpcClientError` once the socket closes; in
  the page none does. `remote` and `dialSessions` dial again every two seconds,
  so a call made again goes through once the app or DevTools is back.

### Serve the Kabuki routes on a DevTools Server

`kabukiRoutes` is every Kabuki route, sharing one registry of the live
Kabuki Sessions; mount it with the Server's other routes.

```ts
import { createServer } from 'node:http';
import { Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer';
import { kabukiRoutes } from '@kestack/devtools-kabuki/devtools';

const server = HttpRouter.serve(
  kabukiRoutes({
    origins: ['http://127.0.0.1:14400'],
    addressOf: (name) => `http://127.0.0.1:14400/tabs/${name}`,
  }),
).pipe(
  Layer.provide(
    NodeHttpServer.layer(createServer, {
      port: 14400,
      disablePreemptiveShutdown: true,
    }),
  ),
);
```

How it works:

- `/kabuki/connect` takes any origin, and records it. A Kabuki Session
  has a name unique among the live ones, and follows the page it moves to.
  One whose socket closes is listed for a minute more, with its `leftAt`.
- `addressOf` gives the page of a Kabuki Session in DevTools, which the app's
  Remote tab shows; without it, it shows none.
- `/kabuki/sessions` and `/kabuki/session/:name` read and move tabs, so
  they answer only a request with no `Origin`, as from the CLI, or with one
  of `origins`. A name no live Kabuki Session has answers 404 with
  `KabukiSessionNotFound`.
- `/kabuki/session/:name` answers the same RPC group the tab serves, each
  call passed to the tab; its socket closes once the Kabuki Session is gone.
- The Server going down leaves the list as it was: its watchers never see
  the Kabuki Sessions leave one by one.
- It also registers the `kabuki_*` MCP tools, each a Kabuki Session's call
  by name, on the server's `McpServer` from `effect/ai`; they reach a tab
  through the same registry. With no `McpServer.layerHttp` mounted beside
  it, the tools are registered and nothing serves them.
