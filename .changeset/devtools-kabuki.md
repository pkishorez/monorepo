---
'@kestack/devtools-kabuki': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`, and `@kestack/use-gesture`, a new peer.
- **Breaking:** the drawer is now the Overlay. A floating button, or `Ctrl /` or the keys given as `shortcut`, shows and hides it, and it comes back as it was left.
- **Breaking:** `./devtools` exports `Inspector`, `InspectorView` and `InspectorTab` in place of `Devtools`, `DevtoolsView`, `DEVTOOLS_BUTTON`, `Shown`, `Page` and `Kept`. `remote` is `remoteKabukiSessionLayer`, `recorderOf` is `startRecorder`, and `askingFor` is gone.
- **Breaking:** Stories are now Scenes, as in Kabuki: the MCP tool `kabuki_stories` is `kabuki_scenes`, `KabukiSession.stories` is `scenes`, `StoryRefused` is `SceneRefused`, and `ListedStory` is `ListedScene`.
- **Breaking:** `kabukiRoutes` no longer builds its own Sessions: provide `kabukiSessionsLayer` once.
- **Breaking:** DevTools takes only a page on this computer, a page from `pageOrigins`, or one with the `token`. Any other is refused with 403. It also refuses a page built with an older or newer protocol, so update this package in the app and DevTools together.
- **Breaking:** DevTools no longer renames a page whose name is taken. The page is told `Taken`, does not connect, and may take the name over or use a new one.
- **Breaking:** a production build dials DevTools, and loads and shows the Overlay, only when the page is opened with `?devtools=<token>`.

**Minor**

- Over an app with Flows, DevTools opens as a small card with them, in groups: open one to see its steps, and play it at once or at 0.5 to 3 times its real speed. While it plays, the card is a small strip the app shows through, with the step it is at; it opens to a timeline, where a tap on any step goes there, back or ahead. **New flow** and **Add step** put one together from only what may happen next, and a group or all are run with one tap.
- `KabukiSession` has `flows`, `playFlow` and `setFlowSpeed`, or fails with `FlowRefused`, and the MCP tools gain `kabuki_flows` and `kabuki_play_flow`. `flowTests(folder, world)`, from `/fake-tests`, makes a test of each Flow on a phone and on a desktop.
- On a phone the card is as wide as the screen and is used with swipes: right goes back, down puts it away, left and right go from step to step as a flow plays, up shows all steps, and a finger along the bar goes to any of them. With a keyboard, Escape goes back.
- DevTools stays above everything on the page, also a dialog or a popover the app opens after it.
- Over an app without Flows, it opens as a small card with each Move the FakeWorld says can happen now: a flow, with gaps between its steps, shows how long it is, and its steps and where it is as it plays; an event happens at once. A flow plays step by step, at once, fast, as written or slowly, and a ring around the floating button fills as it goes. **Go to** takes the app to a Scene.
- `KabukiSession` has `moves`, the Moves that can happen now, and `move`, which plays one and tells each step, or fails with `MoveRefused`.
- The Inspector has four tabs: Play, with the flows, or the Moves and Scenes; Fakes, grouped by the machine they run on; Actors; and Console. **Play all** plays every Scene and marks each passed or failed. `InspectorTab` is `play`, `fakes`, `actors` or `console`, and `InspectorSpeed` is the speed to keep. A row of Actors opens its Actor in full, **Pick** opens the innermost Actor under the next tap on the page, and Console runs JavaScript in the page.
- A program with no page, such as a server or a CLI, connects its Runtime to DevTools with `connectRuntime(runtime, { name })`, from the new `@kestack/devtools-kabuki/program`. It does nothing unless DevTools' Workbench started it.
- DevTools can take your own production pages: `connect` and `kabukiRoutes` take a `token`, and `evaluate: false` refuses to run code in the page.
- The Overlay says what DevTools sees of the page, and where it dials. **Change URL** points it elsewhere, and **Retry** dials at once.
- `fakeApp(world)`, from the new `@kestack/devtools-kabuki/fake-app`, draws an app on its Fakes with the Overlay, in a built page too. `playEverything(folder, world)`, from `/fake-tests`, plays every Scene and Move in Chrome and gives the problems.
- `makeLink()` makes the page's line to DevTools as a value: give it to both `connect({ link })` and `<KabukiDevtools link={link}>`.
- The MCP tools gain `js_eval`, `kabuki_instance`, `kabuki_moves` and `kabuki_move`, and `kabuki_play` without an `id` plays every Scene. `KabukiSession` has `evaluate`, `pick`, `takeOver`, `rename`, `retry` and `dialAt`, and a `kind`, `Page` or `Program`.
- A Kabuki Session says whether its app is on fakes, `isOnFakes`.
- DevTools shows how each Scene went, with the reason under one that failed. `actions` gives each Message the `states` that take it.

**Patch**

- A Session whose line drops is Reconnecting for 30 seconds, then Gone. A call waits up to 10 seconds for it, and a stream follows it to its new line. A page that reloads gets its name back at once.
- Code run in the page that has not settled in 10 seconds answers that it timed out.
- Nothing is recorded until the page dials DevTools or DevTools first reads the app.
- The Inspector's selected tab is marked in ink, where it had the theme's color.
