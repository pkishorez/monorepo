# @kestack/devtools-kabuki

## 0.0.17

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Everything a DevTools panel asks of a running Kabuki app is now ten calls on one Service, `KabukiSession`. They are answered in the page or through the DevTools Server. The Inspector is one Board that reads and moves the app only through these calls. The package has two entry points: `./app` for the app and `./devtools` for DevTools.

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

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba), [`d247923`](https://github.com/pkishorez/monorepo/commit/d24792365389f23988fae1658ea3d719fef87f5c), [`232dc20`](https://github.com/pkishorez/monorepo/commit/232dc20f92a0dc91ed51c498f241b68f84526790), [`b4300b5`](https://github.com/pkishorez/monorepo/commit/b4300b5580fecfbb74f34c11d01f75c22dfa14e9), [`9e87206`](https://github.com/pkishorez/monorepo/commit/9e872062be186783f13fcba18800d6e3600814af), [`35b3265`](https://github.com/pkishorez/monorepo/commit/35b32658a6d6cdb8bf9855cc639d9c0d69d47c42), [`7f748ad`](https://github.com/pkishorez/monorepo/commit/7f748ad9376365c22ba5146b2a8c4f11aa45bfa4), [`7d24537`](https://github.com/pkishorez/monorepo/commit/7d2453794c6156501daca47fa1b794dabb8cea3a), [`5648389`](https://github.com/pkishorez/monorepo/commit/564838942759923eb0d3bce3738b5c578ad43dc5), [`2b60c11`](https://github.com/pkishorez/monorepo/commit/2b60c11e1a5ee00630532f477b1ae0585922616e), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee), [`ca372b0`](https://github.com/pkishorez/monorepo/commit/ca372b0c216e326de8de2e217405bbb81b63875d), [`a7b22ee`](https://github.com/pkishorez/monorepo/commit/a7b22eecf0ce3cc4be2677ff71efb8b75f6606de), [`3ea3c49`](https://github.com/pkishorez/monorepo/commit/3ea3c49293c4259f7f3bc1a5838bae77c1741cf3), [`eb4b4c2`](https://github.com/pkishorez/monorepo/commit/eb4b4c232008ae8c6b4273750190092872b4a6dc), [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c), [`ec11b6b`](https://github.com/pkishorez/monorepo/commit/ec11b6b796b52cecdb0cad4f59fa215498bace89), [`df68597`](https://github.com/pkishorez/monorepo/commit/df68597356be71dff36d2da4b429018d577327a4), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/web-platform@0.0.7

## 0.0.16

### Patch Changes

- Updated dependencies [[`b9743d7`](https://github.com/pkishorez/monorepo/commit/b9743d7e3b0940f20c83c1e97f335ff4c61c7a79), [`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497), [`0346a01`](https://github.com/pkishorez/monorepo/commit/0346a012e50c4c35fabfc9b7a831f91f1469650a), [`58b7d35`](https://github.com/pkishorez/monorepo/commit/58b7d354746d54cbea5dcd123ed3f7e7b8cbe321), [`3944cfc`](https://github.com/pkishorez/monorepo/commit/3944cfc821de6202a60dda1b8c9ed40e18ab7de0), [`db868c4`](https://github.com/pkishorez/monorepo/commit/db868c49075e09bf97c3e35bee7a335d5eb359fb)]:
  - @kestack/web-platform@0.0.6
  - @kestack/kabuki@0.0.5
