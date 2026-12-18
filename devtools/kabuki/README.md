# @kestack/devtools-kabuki

Kabuki apps in DevTools: the Inspector, a panel that reads and moves a running app through one Kabuki Session's ten calls, answered in the page or through the DevTools Server

## Big picture

A [Kabuki](../../foundation/kabuki/README.md) app keeps no History: its
Runtime tells whoever subscribes each entry it plays. This package's
Recorder keeps it, one per app from the moment the app mounts: the Snapshot
it started from and each entry after, in one line, folding the oldest into
its start past a window of 500. Only the tab the app runs in has the
Actors' code to replay them, so the tab answers for itself. Everything a DevTools panel
asks of a running app is ten calls behind one Service, `KabukiSession`:
the History, each entry once and where the app is; one Step, its tree, its
Message and what it changed; one Instance whole, with the Messages it
takes; Previewing a Step, Forking, Sending a Message, a stream of the app's
Fakes, running a control on one, the app's Stories, and playing one. The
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

The Inspector is the panel that shows it, a Kabuki app of its own that
reads and moves the app only through `KabukiSession`: one Board of the app's
Instances over the Timeline of every Step. What it shows and how it moves is in
[docs/inspector.md](./docs/inspector.md). How the code is split, and where a
change goes, is in [docs/story.md](./docs/story.md).

The package has two doors. `./app` is for the app: `connect`, an
Attachment that dials DevTools, and the Inspector beside the app in its
own page, bare, or full screen over the app in the Web Platform's Dialog. `./devtools` is for the
DevTools app and Server: the Inspector to place as a Child, its canvas to
draw beside it, the routes,
`remote` for one live Kabuki Session, `recorderOf` for an app's Recorder,
the live list, and the Schemas and errors of the calls. The Fakes are
[`@kestack/kabuki/fake`](../../foundation/kabuki/README.md)'s: a FakeWorld
given to `connect` is shown and driven through `world` and `control`, and
its [Stories](../../foundation/kabuki/docs/stories.md) listed and played
through `stories` and `play`. The words used here (Kabuki Session,
Environment, the ten calls, Shape, Story, Attachment, Inspector, Actions) are defined in [CONTEXT.md](./CONTEXT.md).

## Install

```sh
pnpm add @kestack/devtools-kabuki
```

Peer dependencies:

- `@kestack/kabuki`: the app whose entries, Snapshots and FakeWorld are answered.
- `effect` (`^4.1.5`): the calls are Effects and Streams, served as an
  Effect RPC group with Effect's socket protocol.
- `@kestack/web-platform`, `react`, `react-dom`: what the Inspector is
  drawn with, the Dialog `KabukiDevtools` puts it in, and the Theme whose
  classes `./inspector/sources.css` hands an app's Tailwind.

## Exports

### `@kestack/devtools-kabuki/app`

The app's side.

| Export            | What it does                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connect`         | An Attachment that connects the app to the DevTools Server as a Kabuki Session and answers its ten calls there, with its FakeWorld when given one, or a function that loads it. |
| `KabukiInspector` | The Inspector beside a running app in the same page, its Kabuki Session answered in the page by that app and its FakeWorld when given one, or a function that loads it.         |
| `KabukiDevtools`  | The Inspector full screen over the app in the Web Platform's Dialog, its code loaded the first time it opens; the app is left as it is.                                         |

### `@kestack/devtools-kabuki/devtools`

The DevTools side: its Server's routes, and the calls of any live Kabuki
Session through it. It needs only `effect`, so its clients run in a browser
too.

| Export                  | What it does                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Inspector`             | The Inspector's root Actor, to place as a Child with a `KabukiSession` Provided, as DevTools does with `remote`.                                                                                     |
| `InspectorView`         | The Inspector's View, to draw where its Child is placed.                                                                                                                                             |
| `World`                 | The app's FakeWorld as an Actor: each Fake's state now and its controls, run without waiting; the Inspector places it when given `world: true`, or a host places it itself and gives `world: false`. |
| `WorldView`             | World's View: a card per Fake, a button per control, and a dialog for a control that takes a payload.                                                                                                |
| `hasFakes`              | Whether World has heard any Fakes, for a parent to show it only then.                                                                                                                                |
| `useSpace`              | The pan and zoom canvas the Board draws on, as a React hook: ⌘ or Ctrl and the wheel or a pinch zooms, a drag pans, and it glides to show a rect, or to centre one at the zoom it has.               |
| `unionOf`               | The smallest rect around a few rects, as `useSpace` shows them.                                                                                                                                      |
| `CARD_SPRING`           | The spring a card on the canvas moves with.                                                                                                                                                          |
| `KabukiSession`         | The Service of one Kabuki Session's ten calls: `history`, `step`, `look`, `preview`, `fork`, `send`, `world`, `control`, `stories`, `play`.                                                          |
| `remote`                | The `KabukiSession` Layer of one live Kabuki Session, by name, through a DevTools Server's `/kabuki/session/:name`.                                                                                  |
| `dialSessions`          | A client of the live Kabuki Sessions, `list` and `watch`, through a DevTools Server's `/kabuki/sessions`.                                                                                            |
| `kabukiRoutes`          | The Layer of routes a DevTools Server mounts on its HttpRouter: `/kabuki/connect`, `/kabuki/sessions`, `/kabuki/session/:name`, and the `kabuki_*` MCP tools.                                        |
| `CONNECT_PATH`          | The DevTools Server path a Kabuki Session dials, `/kabuki/connect`.                                                                                                                                  |
| `KabukiSessionSummary`  | The Schema of a live Kabuki Session as listed: name, app, Environment, page, origin, when it connected.                                                                                              |
| `KabukiSessionNotFound` | The error for a name no live Kabuki Session has; lists those that are.                                                                                                                               |
| `grouped`               | Kabuki Sessions by app, A to Z, then Environment, this computer's first: how DevTools' page and CLI list them.                                                                                       |
| `isLocalEnvironment`    | Whether an Environment is a host on this computer, as `localhost:5173`.                                                                                                                              |
| `StepNotFound`          | The error for a Step no longer kept; says the oldest and newest kept.                                                                                                                                |
| `InstanceNotFound`      | The error for a Path no Instance has; lists the Instances there are.                                                                                                                                 |
| `MessageRefused`        | The error for a Message its Instance's Actor does not take, or its Schema refuses; says why.                                                                                                         |
| `Previewing`            | The error for a Message Sent while the app Previews a past Step: go back to now to send.                                                                                                             |
| `ControlRefused`        | The error for a control the FakeWorld would not run: no FakeWorld, no such Fake or control, a payload refused, or its own reason.                                                                    |
| `StoryRefused`          | The error for a Story `play` cannot play: no FakeWorld, no Stories, or no Story with the id.                                                                                                         |

### `@kestack/devtools-kabuki/dock`

The Dock devtools sit in beside a page, and the Dialog that opens them over a page the Dock cannot lay out. `KabukiDevtools` (`./app`) puts the Inspector in the Dialog.

| Export           | What it does                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DevtoolsDialog` | Opens devtools full screen over a page it never wraps or lays out, drawn beside it, from the Dock's corner button and Ctrl+/ unless `shortcut` is off; Escape closes them, unless something inside took it first. Kept open across reloads; on a phone, nothing with `onPhones` off.                                                                                                                          |
| `DevtoolsDock`   | Wraps a page with devtools opened from a corner button of one fixed size and place, or Ctrl+/ unless `shortcut` is off: full screen, a resizable bar or side panel, or a floating window, kept across reloads; phones get only full screen and the bar, or nothing with `onPhones` off. With `scrolls="window"`, a page that scrolls the window stays in the document's flow, the bar or panel fixed over it. |

### `@kestack/devtools-kabuki/viewers/*`

The viewers the Inspector and DevTools show values and sources in, one subpath each: `viewers/json`, `viewers/diff-viewer` and `viewers/source-viewer`.

| Export               | What it does                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `JsonViewer`         | Shows a JSON value as a collapsible view.                                                      |
| `JsonTree`           | Shows a JSON value as an expandable tree.                                                      |
| `JsonEditor`         | Edits JSON text in CodeMirror.                                                                 |
| `DiffViewer`         | Shows one file's diff, side by side or unified; its options can be held by the caller to keep. |
| `defaultDiffOptions` | The options a diff opens with: split, unwrapped, both sides, folded.                           |
| `SourceViewer`       | Shows highlighted source with line numbers, ranges and diff lines.                             |

### `@kestack/devtools-kabuki/inspector/sources.css`

| Export        | What it does                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sources.css` | A Tailwind `@source` for the classes of this package's panel, Dock and viewers, and the viewers' code colours, to `@import` beside the Web Platform's stylesheet. |

## Usage

### Inspect an app in its page, and connect it to DevTools

Wrap the app in `KabukiDevtools`: its button in the bottom-right corner,
or Ctrl+/, opens the Inspector full screen over the app, answered in the
page, and Escape closes it. Attach
`connect` to the app as well, and each time Kabuki starts it in a browser
it dials DevTools and answers its ten calls there until the app stops.
Given the app's FakeWorld, both show each Fake and run its controls. This
is how code, this monorepo's app, places them while developing.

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
      onPhones={false}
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

- The Inspector is its own Kabuki app, one per app inspected, named after
  it and keeping no History of its own; nothing of it is in the app's.
  Full screen over the app it is frosted glass. `KabukiInspector` is the
  bare panel, to place anywhere: `presenting` draws only the Board, and
  `timelineAt: 'top'` puts the Timeline over it.
- A Step picked is read, not played: the app stays at its Head unless the
  preview setting is on. An open card's Actions Send only at the Head, so
  on a past Step they offer to go to now. A Message Sent says `handled`,
  `ignored`, `queued`, `refused` with its reason, or why it was not sent.
- The app's FakeWorld is answered by `world`, `control`, `stories` and
  `play`; the Inspector shows World beside the Board, with a Stories tab
  when the FakeWorld was given Stories.
- `world` may be a function that loads the FakeWorld, such as
  `() => import('./fake.ts').then((fake) => fake.world)` behind a check
  that the app runs its fakes, so a build that never does carries none of
  them: code passes its own so.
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
same ten calls the page answers. This is lifted from the test that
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
  yield* session.preview({ at: 'start' });
  yield* session.preview({ at: null });
  yield* session.fork({ from: 'start' });
  yield* session.control({
    fake: 'lights',
    control: 'Switched',
    payload: { on: true },
  });
  const stories = yield* session.stories();
  const report = yield* session.play({ id: stories[0]!.id });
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
- `preview({ at })` shows the app as it was at a Step, Kabuki's Seek; `null`
  goes back to the Head. `fork({ from })` carries the app on from a Step:
  the entries after it are dropped, in a new epoch.
- `send({ to, message })` decodes the Message by its Actor's Schema and Sends
  it from `{ kind: 'outside', name: 'devtools' }`. It answers what Kabuki's
  send did (`handled`, `ignored`, `queued`, `refused`), or fails with
  `InstanceNotFound`, `MessageRefused` or `Previewing`.
- `world()` streams each Fake of the FakeWorld: its name, a Shape of its
  state, its state encoded and its controls with a Shape of each payload;
  none without a FakeWorld. `control` runs `world.control` and answers
  `'done'`, or `ControlRefused` with the reason.
- `stories()` lists the FakeWorld's Stories depth first, each with its id,
  name, depth, parent and Actor; none without a FakeWorld or Stories.
  `play({ id })` plays the path to one, the app opened anew on a world built
  again, a new Runtime and History, and answers the Report: each Story on the path,
  each step, and the first failure. It fails with `StoryRefused` when there
  is no FakeWorld, no Stories or no Story with the id. After it, the app is
  whoever's to drive.
- A call made before the app has its Runtime waits for it. A Step no longer
  kept fails with `StepNotFound`, naming the oldest and newest kept.
- Every call can also fail with `RpcClientError` once the socket closes;
  in the page none does.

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
  kabukiRoutes({ origins: ['http://127.0.0.1:14400'] }),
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

- `/kabuki/connect` takes any origin, and records it. A Kabuki Session is
  kept while its socket is open, under a name unique among the live ones,
  and follows the page it moves to.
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
