---
'@kestack/devtools-kabuki': patch
---

Everything a DevTools panel asks of a running Kabuki app is now ten calls on one Service, `KabukiSession`. They are answered in the page or through the DevTools Server. The Inspector is one Board that reads and moves the app only through these calls. The package has two entry points: `./app` for the app and `./devtools` for DevTools.

**Breaking**

- Install Effect 4.1.5 or newer. The `effect` peer is now `^4.1.5`.
- Stop importing `./api`, `./session`, `./server` and `./inspector`. They are gone. `./inspector/sources.css` stays.
- Import `connect`, `KabukiInspector` and `KabukiDevtools` from `./app`.
- Import `Inspector`, `InspectorView`, `KabukiSession`, `remote`, `dialSessions`, `kabukiRoutes`, `CONNECT_PATH`, the Schemas and the errors from `./devtools`.
- Move to the ten calls of `KabukiSession`: `history`, `step`, `look`, `preview`, `fork`, `send`, `world`, `control`, `stories` and `play`. They replace the Kabuki Session Api's `info`, `named`, `history`, `watch`, `page`, `snapshot`, `changes`, `graph`, `node`, `travel` and `fork`.
- Replace `travel` with `preview({ at })`. Pass `null` to go back to the Head.
- Replace `inMemory` and `dialSession`, which are gone. `KabukiInspector` answers the calls in the page. `remote(origin, name)` gives the `KabukiSession` Layer of a live Kabuki Session through a DevTools Server.
- Call `connect(options)` without a Runtime first. It is now only an Attachment.
- Rename `InspectorLive` to `Inspector`. Its Input is `{ presenting, place, world }`.
- Stop using the Travel the app switch, following one Instance's Trail, and the `Story` type. They are gone.
- Expect the History's first Step to be `'start'`, not `'init'`.
- Stop using `PathNotFound`, `DEFAULT_ENVIRONMENT`, `serialization`, `ASKED`, `DEVTOOLS_PATH`, `KabukiSessionsApi`, `SESSIONS_PATH` and `sessionPath`. They are gone.
- Use the new types from `./devtools`. The old Schemas (`Info`, `SnapshotView`, `Graph`, `GraphNode`, `Changes`, `Blueprint`, `Known` and the rest) are gone.

**Minor**

- `history({ from })` streams where the app is and every entry kept on every Branch, in light form. It picks up after the entries the caller already holds.
- `step({ at })` gives the tree of Instances at one Step, the Message played with its Commands and Emits, and what changed per Instance.
- At the Head, `step` also gives the Work report: each Instance's Workers, running Commands and Provides, the app's Layer, the latest failures, and whether the app is Settled.
- `look({ at, address })` gives one Instance in full, with a Shape for every Message it takes.
- `send({ to, message })` sends a Message to an Instance by its Address. It answers `handled`, `ignored`, `queued` or `refused`, or fails with `InstanceNotFound`, `MessageRefused` or `Previewing`.
- `world()` streams each Fake of a FakeWorld from `@kestack/kabuki/fake` passed to `connect({ world })`.
- `control({ fake, control, payload })` runs one of a Fake's controls, or fails with `ControlRefused`.
- `world` can be a function that loads the FakeWorld, so a build that never runs its fakes carries none.
- `stories()` lists the Stories of the FakeWorld passed to `connect`, depth first. Each has its id, name, depth, parent and Actor. It lists none without a FakeWorld or Stories.
- `play({ id })` plays the path to one Story and answers with its Report, or fails with `StoryRefused`.
- The Inspector shows the app's Stories as a tab beside World. The tree starts with only its openings.
- Clicking a Story row plays it, marks it passed or failed, and opens what may follow it. Every other branch closes.
- A chevron opens or closes a branch without playing it. A long name scrolls in its row.
- Above the tree, the story so far reads the path played, such as "…, then chooses Google". Each Story is marked, and its steps are one tap away.
- On a screen too narrow for both, World and Stories slide over the Board from a button on the Timeline. The back button or Escape closes them.
- `kabuki_stories` lists an app's Stories as a tree for an agent.
- `kabuki_play` plays one Story by its id or last part. It answers with each Story on the path, its steps and the look.
- `KabukiInspector({ runtime, world?, presenting?, timelineAt?, overlay?, dotted?, className? })` shows the Inspector beside a running app in the same page.
- `KabukiDevtools({ runtime, world?, storageKey, onPhones?, children })` shows the Inspector full screen over the app, from the Web Platform's `DevtoolsDialog`. It loads the first time it opens and leaves the app untouched.
- The Inspector is one Board: the Instances at the shown Step, as cards in a tree running left to right, over the Timeline.
- A card shows its name, Actor, key, State, Model, Props, Workers and what it provides.
- Rows the Step changed are amber, added rows green, and removed rows red. A changed value opens as an inline diff.
- The Message a card took sits as a chip above it, with a curve from the card or Worker that sent it.
- The chip opens how the Message got there, Step by Step back through Emits and Commands. It shows its payload, what it changed and what it asked for.
- Opening a card shows the whole Instance and its Actions. Every Message it takes in its State is a form built from its Shape, and is sent with its result shown.
- Picking a Step reads it without moving the app.
- One setting previews the picked Step in the app. Another shows what the Step removed.
- Fork carries on from the shown Step on a new Branch.
- World sits beside the Board when the app has Fakes. It has a card per Fake with its current state and a button per control, with a dialog for a control that takes a payload.
- `World`, `WorldView` and `hasFakes` are exported so a host can place World itself.
- `./devtools` also exports the Board's canvas, `useSpace`, `unionOf` and `CARD_SPRING`.
- The DevTools Server's `kabukiRoutes` also registers the `kabuki_*` MCP tools, which read and drive a Kabuki Session through these calls.
- The Inspector says when a value was set by an Actor's `data` read, or by a Message sent by an Operation.

**Patch**

- The canvas zooms only with Cmd or Ctrl plus the wheel, or a pinch. A drag pans. On touch, two fingers pinch and pan.
- A card with more than eight Children shows five. The rest fold behind a card that finds and picks them.
- A Worker that runs per key lists its keys the same way.
- On the Timeline, a Message sent again to the same Instance is a short tick, so the Steps that differ stand out.
- A number shows as a time only when it is a whole number of milliseconds between 2001 and 2100. A large number such as `Number.MAX_SAFE_INTEGER` no longer stops the Inspector from drawing.
- A server going down is now told apart from a client leaving, since `Exit.hasInterrupts` no longer narrows an Exit to a failure.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
