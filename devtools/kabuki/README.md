# @kestack/devtools-kabuki

DevTools for Kabuki apps: an Overlay over the running app with the Inspector in it, what it can play, its fakes, its Actors in full and a console, and the same Inspector for an app open elsewhere, through the DevTools Server

## Big picture

A [Kabuki](../../foundation/kabuki/README.md) app keeps no History: its
Runtime tells whoever subscribes each entry it plays. This package's
Recorder keeps it, one per app from the moment the app dials DevTools or
DevTools first reads it, so a production build that never does records
nothing: the Snapshot
it started from and each entry after, in one line, folding the oldest into
its start past a window of 500. Only the tab the app runs in has the
Actors' code to replay them, so the tab answers for itself. Everything DevTools
asks of a running app is twenty-four calls behind one Service, `KabukiSession`:
the app's tree of Actors, what one can do now, a box around it on the page,
the one under a tap, Sending it a Message; the app's Fakes, running a control on one, its Flows, playing one and at what speed, what can happen now and playing it, its Scenes,
playing one, and starting everything over; whether DevTools sees the app,
taking its name over, using another, dialing again now or at another URL;
and, for an agent, the History, one
Step, one Instance whole and running code in the page. The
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

The Inspector, and the Overlay that holds it over the app, are Kabuki apps
of their own that read and move the app only through `KabukiSession`. What
they show and how they move is in [docs/inspector.md](./docs/inspector.md). How the code is split, and where a
change goes, is in [docs/story.md](./docs/story.md).

The package has three doors. `./program` is for a program with no page, such
as a server or a CLI: `connectRuntime` serves its Runtime's calls the same
way. `./app` is for the app: `connect`, an
Attachment that dials DevTools, the Overlay over the app, and the Inspector
placed in its page. `./devtools` is for the DevTools app and Server: the
Inspector's Actor to place as a Child, the routes and the `KabukiSessions` they share,
`remoteKabukiSessionLayer` for one live Kabuki Session, `startRecorder` for an app's Recorder,
the live list, and the Schemas and errors of the calls. The Fakes are
[`@kestack/kabuki/fake`](../../foundation/kabuki/README.md)'s: a FakeWorld
given to `connect` is shown and driven through `world` and `control`, its
[Flows](../../foundation/kabuki/docs/flows.md) through `flows`, `playFlow` and
`setFlowSpeed`, and, in an app that has not moved over, its
[Moves](../../foundation/kabuki/docs/scenes.md#moves) through `moves` and
`move`, and its [Scenes](../../foundation/kabuki/docs/scenes.md) through
`scenes` and `play`. The words used here (Kabuki Session,
Environment, the calls, Shape, Story, Check, Scene, Move, Speed, Attachment, Overlay,
Inspector, Play, Fakes, Actors, Pick, Console, Link) are defined in [CONTEXT.md](./CONTEXT.md).

## Install

```sh
pnpm add @kestack/devtools-kabuki
```

Peer dependencies:

- `@kestack/kabuki`: the app whose entries, Snapshots and FakeWorld are answered.
- `effect` (`^4.1.5`): the calls are Effects and Streams, served as an
  Effect RPC group with Effect's socket protocol.
- `@kestack/web-platform`, `@kestack/use-gesture`, `react`, `react-dom`:
  what the Overlay and the Inspector are drawn with. Import `./styles.css` after the Web Platform's in the app's Tailwind.

## Exports

### `@kestack/devtools-kabuki/app`

The app's side.

| Export           | What it does                                                                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connect`        | An Attachment that connects the app to the DevTools Server as a Kabuki Session and answers its calls there, with its FakeWorld when given one, or a function that loads it. Takes `url`, `token`, `name`, `environment`, `world` and `link`. |
| `KabukiDevtools` | The app, with the DevTools Overlay over it, its code loaded apart from the app's; nothing until it is given a running app. Takes `runtime`, `world`, `storageKey`, `shortcut` (`ctrl+/`) and `link`.                                         |
| `KabukiPanel`    | The Inspector inline, drawn where it is put, such as under a demo.                                                                                                                                                                           |
| `makeLink`       | The page's line to DevTools, a Kabuki Runtime of the `Tab` Actor, to give to both `connect` and `KabukiDevtools`, so the Overlay's header says what DevTools sees of the page.                                                               |

### `@kestack/devtools-kabuki/program`

A program's side. It carries no React and no Fakes.

| Export           | What it does                                                                                                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `connectRuntime` | An Effect that connects a program's Runtime to the DevTools its env names, until its Scope closes: `connectRuntime(runtime, { name })`. With none of that env it does nothing. It never fails: env that is wrong is a warning in the log. |

### `@kestack/devtools-kabuki/devtools`

The DevTools side: its Server's routes, and the calls of any live Kabuki
Session through it. It needs only `effect`, so its clients run in a browser
too.

| Export                         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Inspector`                    | The Inspector's Actor, to place as a Child with a `KabukiSession` Provided, and nothing else, as DevTools does with `remoteKabukiSessionLayer`. Its Input is `{ tab, wide, floats }`: `tab` is `play`, `fakes`, `actors` or `console`, `floats` lets it be a card and is `false` anywhere but over the app, and `wide` says how an Actor in full opens: `page` over the tree, or `trail` as the next screen of the `Trail` it is placed in. Its Props are `awake`, whether it is seen, and `speed`, how fast Moves play. It Emits `Switched` with the tab shown and `SpeedPicked` with the speed picked, to keep, and `Located`, `Picking` and `Picked` while the page needs to be seen. |
| `InspectorView`                | Its View, to draw where its Child is placed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `InspectorTab`                 | The Schema of its tabs, to check a kept one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `InspectorSpeed`               | The Schema of the speed Moves play at, 0, 0.5, 1 or 3, to check a kept one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `startRecorder`                | An app's Recorder: its entries, and Seeking and Forking through them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `KabukiSession`                | The Service of one Kabuki Session's calls: `outline`, `actions`, `mark`, `pick`, `send`, `world`, `control`, `flows`, `playFlow`, `setFlowSpeed`, `moves`, `move`, `startOver`, `scenes`, `play`, `link`, `takeOver`, `rename`, `retry`, `dialAt`, `history`, `step`, `look`, `evaluate`.                                                                                                                                                                                                                                                                                                                                                                                                |
| `remoteKabukiSessionLayer`     | The `KabukiSession` Layer of one live Kabuki Session, by name, through a DevTools Server's `/kabuki/session/:name`: `remoteKabukiSessionLayer(origin, name)`. `remote` is its old name, kept until DevTools moves to it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `KabukiSessions`               | The Service of every live Kabuki Session on a DevTools Server: `list`, `watch`, `ask` and `follow` one by name, `waitFor(name, timeout)` until one is Connected, `waitGone`, and what `/kabuki/connect` uses to dial, drop and move one.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `kabukiSessionsLayer`          | The one `KabukiSessions` a DevTools Server builds, owned by the `Sessions` Actor, for `kabukiRoutes` and its own code alike.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `dialSessions`                 | A client of the live Kabuki Sessions, `list` and `watch`, through a DevTools Server's `/kabuki/sessions`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `kabukiRoutes`                 | The Layer of routes a DevTools Server mounts on its HttpRouter: `/kabuki/connect`, `/kabuki/sessions`, `/kabuki/session/:name`, and the `kabuki_*` MCP tools. Needs `KabukiSessions`. Takes `origins`, `pageOrigins`, `addressOf`, `token` and `evaluate`.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `programEnv`                   | The env a program needs to dial this DevTools: `programEnv({ url, instance, token })`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `isWithin`                     | Whether a Kabuki Session's name ends with a place: `isWithin('launcher.launcher-1.connect.main.shop', 'connect.main.shop')`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `SessionKind`, `SESSION_KINDS` | What a Kabuki Session is, `Page` or `Program`, and the words for each.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `CONNECT_PATH`                 | The DevTools Server path a Kabuki Session dials, `/kabuki/connect`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `KabukiSessionSummary`         | The Schema of a live Kabuki Session as listed: name, app, kind, Environment, page, origin, whether it is on fakes, `isOnFakes`, when it connected, `status` (`Connected` or `Reconnecting`), and since when it is Reconnecting, `leftAt`, or `null`.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `KabukiSessionNotFound`        | The error for a name no live Kabuki Session has; lists those that are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `StepNotFound`                 | The error for a Step no longer kept; says the oldest and newest kept.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `InstanceNotFound`             | The error for a Path no Instance has; lists the Instances there are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `MessageRefused`               | The error for a Message its Instance's Actor does not take, or its Schema refuses; says why.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `Previewing`                   | The error for a Message Sent while the app Previews a past Step: go back to now to send.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `ControlRefused`               | The error for a control the FakeWorld would not run: no FakeWorld, no such Fake or control, a payload refused, or its own reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `FlowRefused`                  | The error for a Flow that cannot be played: no FakeWorld, or a story that cannot be told; says why.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `MoveRefused`                  | The error for a Move that cannot be played: it cannot happen now, or a step could not be taken; says which, `at`, and why.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `SceneRefused`                 | The error for a Scene `play` cannot play: no FakeWorld, no Scenes, or no Scene with the id.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### `@kestack/devtools-kabuki/fake-app`

| Export    | What it does                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------ |
| `fakeApp` | Takes a FakeWorld and gives `attach`, for `View.app`, and `draw`, which puts the app on the page with the Overlay. |

### `@kestack/devtools-kabuki/fake-tests`

For a test, in Node, with Chrome installed.

| Export           | What it does                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `flowTests`      | A test of each Flow of a FakeWorld at phone and desktop size, its groups nested: `flowTests(folder, world)`.       |
| `playEverything` | Builds the app's `fake/` page, plays every Scene and every Move at phone and desktop size, and gives the problems. |
| `openFakeApp`    | The same page, to play one Flow, Scene or Move of your choice: `openFakeApp(folder, 'flows')`, or `'scenes'`.      |

### `@kestack/devtools-kabuki/styles.css`

| Export       | What it does                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `styles.css` | DevTools' few colours and its State flash, and a Tailwind `@source` for its classes, to `@import` after the Web Platform's stylesheet. |

## Usage

### Connect a program to DevTools

Give a program's Runtime to `connectRuntime`. When DevTools' Workbench
started the program, its tree shows in DevTools like a page's does; anywhere
else nothing happens, so the call can ship.

```ts
import { connectRuntime } from '@kestack/devtools-kabuki/program';
import { Runtime } from '@kestack/kabuki';
import { Effect } from 'effect';

const program = Effect.gen(function* () {
  const runtime = yield* Runtime.scoped(Launcher);
  yield* connectRuntime(runtime, { name: 'launcher' });
});
```

How it works:

- These variables turn it on. The Workbench sets them on every command it
  runs, and a program that another one starts with its env has them too.

| Variable                   | Needed                    | Holds                                                                                 |
| -------------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| `KABUKI_DEVTOOLS_URL`      | with the next one         | The DevTools Server to dial, `http` or `https`, such as `http://127.0.0.1:14400`      |
| `KABUKI_DEVTOOLS_INSTANCE` | with the one before       | Where the program runs, as names between dots, such as `launcher-1.connect.main.shop` |
| `KABUKI_DEVTOOLS_TOKEN`    | when DevTools has a token | The DevTools Server's token                                                           |

- With neither of the first two set, the program dials nothing and records
  nothing. With one missing or malformed it runs on, and a warning names the
  variable.
- Its Kabuki Session is named `<name>.<KABUKI_DEVTOOLS_INSTANCE>`, such as
  `launcher.launcher-1.connect.main.shop`, so everything in one Instance ends
  the same.
- A newer run takes the name over from one that has not ended yet.
- Whoever reaches that DevTools reads the program's whole tree and runs code in
  it. Never set these variables outside development.
- A program has no page, Fakes or Scenes: the Inspector shows its Actors and the Console.

### Open DevTools over an app, and connect it to DevTools

Wrap the app in `KabukiDevtools`: its floating button, or `Ctrl /`, shows
the Overlay, answered in the page. Attach `connect` to the app as well, and
each time Kabuki starts it in a browser it dials DevTools and answers its
calls there until the app stops. Given the app's FakeWorld, both show each
Fake, run its controls, and play its Flows.

```tsx
import type { ReactNode } from 'react';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Start } from '@kestack/kabuki/react/start';
import { document } from '@kestack/web-platform/app/document';
import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';

const world = FakeWorld.make([newBuild, computers]);

const link = makeLink();

export function Devtools({ children }: { readonly children: ReactNode }) {
  return (
    <KabukiDevtools
      runtime={Start.useRuntime()}
      world={world}
      link={link}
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
  attach: [connect({ world, link, environment: 'staging' })],
});
```

How it works:

- The Overlay is its own Kabuki app, one per app, and nothing of it is in the
  app's. `KabukiPanel` draws the Inspector alone, inline, to place anywhere.
- The button is dragged out of the way, and stays there. `shortcut` changes
  the keys, such as `mod+shift+d`, where `mod` is Ctrl or ⌘.
- Over an app on fakes it opens as a card with the app's flows: open one to see
  its steps and play it, or put a new one together. Give the FakeWorld
  [Flows](../../foundation/kabuki/docs/flows.md) to fill it. An app with only
  Scenes and Moves shows those.
- The same `link` given to `connect` and `KabukiDevtools` puts what
  DevTools sees of the page in the Overlay's header. Without one it says
  "Not connected to DevTools."
- A Message shows as an action when it has a `description`, under its `title`
  when it has one. Write the `title` as a verb: "Start an app".
- The box around an Actor is drawn where its View put its `root`.
- `world` may be a function that loads the FakeWorld, such as
  `() => import('./fake.ts').then((fake) => fake.world)` behind a check
  that the app runs its fakes, so a build that never does carries none of
  them.
- `connect` dials DevTools through the page's own site, at `/__devtools`:
  under `vite dev` the web-platform `devtools()` plugin forwards it to the
  DevTools on this computer, so a page on a tunnel or a phone connects with
  nothing to set. The forward takes only a page of its own site. The
  Overlay's header changes it: **Change URL** takes a URL and a token, kept
  for this app in the browser's `localStorage`, and **Use default** forgets
  them. While nothing answers, the header says "DevTools isn’t running at
  this site’s /__devtools." with **Retry**, which dials again at once.
  Why is in
  [ADR 0010](./docs/adr/0010-a-page-dials-devtools-through-its-own-site.md).
- DevTools refuses a page whose DevTools speaks another protocol, and the
  header says which is older: reload the page, or update this package or
  DevTools. Why is in
  [ADR 0009](./docs/adr/0009-a-page-dials-from-an-allowed-origin-with-its-protocol.md).
- Which URL and token win, first to last: the `url` and `token` given to
  `connect`, the switch below (a token only), what Change URL kept, and the
  default. An address comes from the Stage, never typed in app code:
  `connect({ url: import.meta.env.VITE_DEVTOOLS_URL, token:
  import.meta.env.VITE_DEVTOOLS_TOKEN })`. `url: '/__devtools'` dials the
  page's own origin, whose `/kabuki/connect` the Web Platform's `app()`
  pipes to the DevTools Server under `vite dev`, so a phone on a tunnel to
  the app reaches DevTools too.
- A production build, one Vite built with `import.meta.env.PROD`, dials
  nothing until the page is opened with `?devtools=<token>`. `connect` reads
  the token, keeps it in `sessionStorage` for that tab, so it lasts as the
  tab moves around the app, and takes it out of the address bar. Until then
  there is no Overlay either: no button, no shortcut, nothing loaded, so a
  visitor never sees the app's insides. The switch carries a token,
  never a URL: a link someone else sends can only point the page at the
  DevTools its app or its owner chose.
- Never put a token in a production build: the bundle is public. Whoever
  has the token, and reaches DevTools, reads and drives the page, and runs
  code in it. DevTools refuses a dial without its token when started with
  `--token`; see [ADR 0007](./docs/adr/0007-remote-devtools-takes-only-its-owners-pages.md).
- DevTools lists it under its app, then its Environment: `environment`
  when given, else the page's host, else `default`.
- The name asked for is the page's `?kabuki-session`, else `name`, else the
  one this tab used before, else a readable one such as `quiet-otter`.
  DevTools never renames. When another live page holds the name and still
  answers within a second, the app is told it is `Taken` and waits;
  `takeOver()` dials again and takes the name, and the other page is told
  `TakenOver` and stops until asked. A page that no longer answers, as after
  a reload, loses the name at once. `rename({ name })` dials under another
  name, a readable new one when none is given. Why is in
  [ADR 0005](./docs/adr/0005-one-name-one-live-session.md).
- While DevTools is down or restarting the app dials again, from half a
  second up to every ten seconds. Nothing reaches the app: with no
  WebSocket, as on a server, it does nothing.
- The page's line to DevTools is an Actor, `Tab`, run apart from the app
  and the Overlay; `makeLink()` makes one. Why is in
  [ADR 0008](./docs/adr/0008-the-page-connection-is-an-actor.md).

### An app on its fakes

An app's `dev:fake` is one page, its Fakes under it and DevTools over it:

```tsx
import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { layer, world } from './world.ts';

const { attach, draw } = fakeApp(world);

draw(
  View.app(TodosView, {
    layer,
    input: () => ({}),
    name: 'Todos (fake)',
    attach: [attach],
  }),
);
```

Its page needs this package's `styles.css`. A built page has DevTools too, so it
can be shared and tried on a phone. Its one test plays all it has:

```ts
flowTests(join(import.meta.dirname, '../../fake'), world);
```

- Each group is a `describe` and each Flow a test, at phone and at desktop size,
  so `vitest -t "<name>"` plays one or a group.
- A Flow fails when a Step can't be taken, when what it must show is not there,
  and on any error in the page. One more test opens the page by itself.
- Each leaves a picture in `fake/dist/flows/pictures/`.
- One Flow is at `?flow=<id>`.

An app that still has Scenes and Moves plays them with `playEverything(folder,
world)`, which gives the `problems`. Its pictures are in
`fake/dist/scenes/pictures/`, one Scene is at `?scene=<id>`, and a Move after it at
`&move=<id>`.

### Call a live Kabuki Session through DevTools

`remoteKabukiSessionLayer` gives the `KabukiSession` of one live Kabuki Session by name, the
same calls the page answers. This is lifted from the test that
connects an app through a real DevTools Server socket.

```ts
import { Effect, Stream } from 'effect';
import {
  KabukiSession,
  dialSessions,
  remoteKabukiSessionLayer,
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
}).pipe(Effect.provide(remoteKabukiSessionLayer(origin, 'diary')));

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
  `pick()` waits for the next tap or click on the page, which does nothing
  else, and answers `{ address }`, the innermost drawn Instance under it, or
  `null` when Escape or Cancel stops it.
- `startOver()` begins the app and its Fakes again. `link()` streams whether
  DevTools sees the app, `status` `Off`, `Looking`, `Connected`,
  `Unreachable`, `Refused` with its `reason`, `Taken`, `TakenOver` or
  `SwitchedOff`, with its name, the URL it dials, and its page in DevTools
  once `Connected`. `takeOver()`, `rename({ name? })`, `retry()` and
  `dialAt({ url?, token? })` ask the app to dial again, taking the name,
  using another, now, or at another URL, and answer at once; `link()` tells
  how it went.
- `evaluate({ code })` runs `code` in the page as the body of an async
  function and answers `{ value }`, what it returned made JSON-safe (cycles,
  functions, BigInts, Elements, Maps and Sets in words, long ones cut), or
  `{ error: { message, stack } }`, what it threw.
- `send({ to, message })` decodes the Message by its Actor's Schema and Sends
  it from `{ kind: 'outside', name: 'devtools' }`. It answers what Kabuki's
  send did (`handled`, `ignored`, `queued`, `refused`), or fails with
  `InstanceNotFound`, `MessageRefused` or `Previewing`.
- `world()` streams each Fake of the FakeWorld: its name, a Shape of its
  state, its state now and as it began, encoded, and its controls with a Shape of each payload;
  none without a FakeWorld. `control` runs `world.control` and answers
  `'done'`, or `ControlRefused` with the reason.
- `flows()` gives the FakeWorld's Flows, openings and Steps as plain data; none
  without a FakeWorld. `playFlow({ story, speed, from })` opens the app anew and plays
  the opening and Steps with those ids, streaming the Step and act it is at, and
  last its Report. Given `from`, it gets to that Step at once, and plays from
  there. It fails with `FlowRefused` when the story can't be told. It
  stops when its stream is let go. `setFlowSpeed({ speed })` changes the speed as
  it plays, and 0 pauses.
- `moves()` streams the FakeWorld's Moves that can happen now: each with its
  id, name, what it is about, its Actor, and its steps in words; none without
  a FakeWorld. An app whose Moves function throws has none, and its own
  console says why.
- `move({ id, speed })` plays one, streaming the step it is at, and ends when
  the last is done. `speed` multiplies its gaps: 0 skips them, 1 is as
  written. It fails with `MoveRefused`, with the step and why, or with no step
  when the Move cannot happen now. It stops when its stream is let go.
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
  the page none does. `remoteKabukiSessionLayer` and `dialSessions` dial again every two seconds,
  so a call made again goes through once the app or DevTools is back.

### Serve the Kabuki routes on a DevTools Server

`kabukiRoutes` is every Kabuki route, sharing the one `KabukiSessions` the
Server builds from `kabukiSessionsLayer`, owned by one Actor, `Sessions`;
mount it with the Server's other routes, and give the same `KabukiSessions`
to any other code of the Server, such as the Workbench.

```ts
import { createServer } from 'node:http';
import { Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer';
import {
  kabukiRoutes,
  kabukiSessionsLayer,
} from '@kestack/devtools-kabuki/devtools';

const server = HttpRouter.serve(
  kabukiRoutes({
    origins: ['http://127.0.0.1:14400'],
    addressOf: (name) =>
      `http://127.0.0.1:14400/kabuki-apps/${encodeURIComponent(name)}`,
  }).pipe(Layer.provideMerge(kabukiSessionsLayer)),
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

- `token`: every dial must carry it, as `?token=` from a page or
  `authorization: Bearer <token>` from a process; one without it is refused
  with 403 before the upgrade. Tokens are compared in constant time.
- `evaluate: false` answers every `evaluate` and `js_eval` with a refusal;
  it runs by default.
- With no `token`, `/kabuki/connect` takes a page on this computer
  (`http(s)://localhost`, `127.0.0.1` or `[::1]`, any port), a page from one
  of `pageOrigins`, where `https://*.example.com` stands for any subdomain,
  and a process with no `Origin` that dials from this computer; any other is
  refused with 403 before the upgrade, saying to start DevTools with
  `--origin`. It records the origin.
- A page dials with its `protocol`. One older or newer than the Server's is
  told it is refused, `PageOlder` or `PageNewer`, and is never listed. A page
  that does not answer its ping, or answers it with a defect, has stopped
  answering.
- A dial that fails inside DevTools is hung up with nothing said, so the page
  dials again after a wait; only a live page holding the name makes it
  `Taken`. A name is one live
  Kabuki Session, which follows the page it moves to. DevTools pings each
  page every 5 seconds; when its socket closes or it misses two pings, the
  Kabuki Session is `Reconnecting`. A page that dials back under the name
  within 30 seconds is the same Kabuki Session again; after that it is gone
  and leaves the list.
- `addressOf` gives the page of a Kabuki Session in DevTools, which the
  Overlay's header links to; without it, it links nowhere.
- `/kabuki/sessions` and `/kabuki/session/:name` read and move tabs, so
  they answer only a request with no `Origin`, as from the CLI, or with one
  of `origins`. A name no live Kabuki Session has answers 404 with
  `KabukiSessionNotFound`.
- `/kabuki/session/:name` answers the same RPC group the tab serves, each
  call passed to the tab. A call to a Kabuki Session that is Reconnecting
  waits for it, up to 10 seconds, and a stream follows it onto its new
  socket; its socket closes once the Kabuki Session is gone.
- The Server going down leaves the list as it was: its watchers never see
  the Kabuki Sessions leave one by one.
- It also registers the `kabuki_*` MCP tools, each a Kabuki Session's call
  by name, on the server's `McpServer` from `effect/ai`; they reach a tab
  through the same `Sessions`. `kabuki_sessions` marks one Reconnecting,
  `kabuki_instance` is one Instance whole, and `js_eval` is `evaluate`. With no `McpServer.layerHttp` mounted beside
  it, the tools are registered and nothing serves them.

### Wait for a Kabuki Session the Server started

Code in the DevTools Server, such as the Workbench, that starts an app with
`?kabuki-session=<name>` waits for that name with the same `KabukiSessions`
`kabukiRoutes` uses.

```ts
import { Effect } from 'effect';
import { KabukiSessions } from '@kestack/devtools-kabuki/devtools';

const ready = Effect.gen(function* () {
  const sessions = yield* KabukiSessions;
  return yield* sessions.waitFor('workbench-diary', '20 seconds');
});
```

How it works:

- `waitFor(name, timeout)` answers the name's summary once it is Connected,
  at once when it already is, or fails with `KabukiSessionNotFound` after
  `timeout`.
- The page keeps the name it is given exactly: DevTools never renames it.
- `watch`, filtered to one name, follows its status across reconnects:
  `Connected`, `Reconnecting`, then gone from the list.
- A page of DevTools places the Inspector for the name with
  `remoteKabukiSessionLayer(location.origin, name)` as its only Layer.
