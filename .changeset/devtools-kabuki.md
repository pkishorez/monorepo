---
'@kestack/devtools-kabuki': patch
---

Everything a DevTools panel asks of a running Kabuki app is now ten calls behind one Service, `KabukiSession`, answered in the page or through the DevTools Server, and the Inspector is one Board that reads and moves the app only through them. The package has two doors, `./app` for the app and `./devtools` for DevTools.

**Breaking**

- `./api`, `./session`, `./server` and `./inspector` are gone. Import `connect`, `KabukiInspector` and `KabukiDevtools` from `./app`, and `Inspector`, `InspectorView`, `KabukiSession`, `remote`, `dialSessions`, `kabukiRoutes`, `CONNECT_PATH`, the Schemas and the errors from `./devtools`. `./inspector/sources.css` stays.
- The Kabuki Session Api's calls `info`, `named`, `history`, `watch`, `page`, `snapshot`, `changes`, `graph`, `node`, `travel` and `fork` are replaced by the ten calls of `KabukiSession`: `history`, `step`, `look`, `preview`, `fork`, `send`, `world`, `control`, `stories` and `play`. `travel` is `preview({ at })`, `null` going back to the Head.
- `inMemory` and `dialSession` are gone: `KabukiInspector` answers the calls in the page, and `remote(origin, name)` gives the `KabukiSession` Layer of a live Kabuki Session through a DevTools Server.
- `connect(options)` is only an Attachment; it no longer takes a Runtime first.
- `InspectorLive` is `Inspector`, and its Input is `{ presenting, place, world }`. The Travel the app switch, following one Instance's Trail and the `Story` type are gone.
- The History's first Step is `'start'`, not `'init'`.
- `PathNotFound`, `DEFAULT_ENVIRONMENT`, `serialization`, `ASKED`, `DEVTOOLS_PATH`, `KabukiSessionsApi`, `SESSIONS_PATH`, `sessionPath` and the old Schemas (`Info`, `SnapshotView`, `Graph`, `GraphNode`, `Changes`, `Blueprint`, `Known` and the rest) are gone; the new types come from `./devtools`.
- The `effect` peer is now `^4.1.5`.

**Minor**

- `history({ from })` streams where the app is and every entry kept on every Branch, light, picking up after the entries a caller already holds.
- `step({ at })` gives the tree of Instances at one Step, the Message played with its Commands and Emits, and what it changed per Instance; at the Head also the Work report: each Instance's Workers, running Commands and Provides, the app's Layer, the latest failures and whether it is Settled.
- `look({ at, address })` gives one Instance whole, with a Shape of every Message it takes.
- `send({ to, message })` Sends a Message to an Instance by its Address and answers `handled`, `ignored`, `queued` or `refused`, or fails with `InstanceNotFound`, `MessageRefused` or `Previewing`.
- `world()` streams each Fake of a FakeWorld from `@kestack/kabuki/fake` given to `connect({ world })`, and `control({ fake, control, payload })` runs one of its controls, or fails with `ControlRefused`. `world` may be a function that loads the FakeWorld, so a build that never runs its fakes carries none.
- `stories()` lists the Stories of the FakeWorld given to `connect`, depth first, each with its id, name, depth, parent and Actor, none without a FakeWorld or Stories; `play({ id })` plays the path to one and answers its Report, or fails with `StoryRefused`.
- The Inspector shows the app's Stories as a tab beside World, a tree that starts with only its openings: clicking a row plays it, marks it passed or failed, and opens what may follow it, every other branch closed. A chevron opens or closes a branch without playing it, and a long name scrolls in its row. Above the tree, the story so far reads the path played, "…, then chooses Google", each Story marked, its steps one tap away.
- On a screen too narrow for both, World and Stories slide over the Board from a button on the Timeline, and back with the back button or Escape.
- `kabuki_stories` lists an app's Stories as a tree for an agent, and `kabuki_play` plays one by its id or last part, answering each Story on the path, its steps and the look.
- `KabukiInspector({ runtime, world?, presenting?, timelineAt?, overlay?, dotted?, className? })`: the Inspector beside a running app in the same page.
- `KabukiDevtools({ runtime, world?, storageKey, onPhones?, children })`: the Inspector full screen over the app from the Web Platform's `DevtoolsDialog`, loaded the first time it opens; the app is left untouched.
- The Inspector is one Board: the Instances at the Step shown as cards in a tree running left to right, over the Timeline. A card shows its name, Actor, key, State, Model, Props, Workers and what it provides, with the rows the Step changed amber, added green and removed red; a changed value opens as an inline diff.
- The Message a card took sits as a chip above it, with a curve from the card or Worker that sent it; the chip opens how it got there, Step by Step back through Emits and Commands, its payload, what it changed and what it asked for.
- Opening a card shows the Instance whole and its Actions: every Message it takes in its State, each a form built from its Shape, Sent with what came of it.
- Picking a Step reads it without moving the app; a setting previews it in the app, another shows what it removed, and Fork carries on from the Step shown on a new Branch.
- World, beside the Board when the app has Fakes: a card per Fake with its state now and a button per control, a dialog for one that takes a payload. `World`, `WorldView` and `hasFakes` are exported so a host can place it.
- `./devtools` also exports the Board's canvas, `useSpace`, `unionOf` and `CARD_SPRING`.
- The DevTools Server's `kabukiRoutes` also registers the `kabuki_*` MCP tools, each a Kabuki Session's call by name.
- The Inspector says when a value was set by an Actor's `data` read or a Message Sent by an Operation.

**Patch**

- The canvas zooms only with Cmd or Ctrl and the wheel, or a pinch; a drag pans, and two fingers pinch and pan on touch.
- A card with more than eight Children shows five and folds the rest behind a card that finds and picks them; a Worker that runs per key lists its keys the same way.
- On the Timeline, a Message sent again to the same Instance is a short tick, so the Steps that differ stand out.
- A number shows as a time only when it is a whole number of milliseconds between 2001 and 2100, so a large one such as `Number.MAX_SAFE_INTEGER` no longer stops the Inspector from drawing.
- A server going down is told apart from a client leaving, now that `Exit.hasInterrupts` no longer narrows an Exit to a failure.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo.
