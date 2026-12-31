---
'@kestack/devtools-kabuki': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`, and `@kestack/use-gesture`, a new peer.
- **Breaking:** the drawer is now the Overlay. A floating button, or `Ctrl /` or the keys given as `shortcut`, shows and hides it, and it comes back as it was left.
- **Breaking:** `./devtools` exports `Inspector`, `InspectorView` and `InspectorTab` in place of `Devtools`, `DevtoolsView`, `DEVTOOLS_BUTTON`, `Shown`, `Page` and `Kept`. `remote` is `remoteKabukiSessionLayer`, `recorderOf` is `startRecorder`, and `askingFor` is gone.
- **Breaking:** Stories are now Flows, as in Kabuki. The MCP tools `kabuki_stories`, `kabuki_play` and `kabuki_render` are gone: use `kabuki_flows` and `kabuki_play_flow`. In `KabukiSession`, `flows` and `playFlow` take the place of `stories` and `play`, `StoryRefused` is `FlowRefused`, and `ListedStory` is `ListedFlows`.
- **Breaking:** `kabukiRoutes` no longer builds its own Sessions: provide `kabukiSessionsLayer` once.
- **Breaking:** DevTools takes only a page on this computer, a page from `pageOrigins`, or one with the `token`. Any other is refused with 403. It also refuses a page built with an older or newer protocol, so update this package in the app and DevTools together.
- **Breaking:** DevTools no longer renames a page whose name is taken. The page is told `Taken`, does not connect, and may take the name over or use a new one.
- **Breaking:** a production build dials DevTools, and loads and shows the Overlay, only when the page is opened with `?devtools=<token>`.

**Minor**

- Over an app with Flows, DevTools opens as a small card with them, in groups: open one to see its steps, and play it at once or at 0.5 to 3 times its real speed. While it plays, the card is a small strip the app shows through, with the step it is at; it opens to a timeline, where a tap on any step goes there, back or ahead. A cursor glides to each button and field the flow touches, presses it so that it sinks, and types at a person's pace; what is out of sight is scrolled to. **Sounds** makes the clicks and typing heard, off until turned on. `KabukiSession` has `flowSound` and `setFlowSound` for it. **New flow** and **Add step** put one together from only what may happen next, and a group or all are run with one tap.
- `KabukiSession` has `setFlowSpeed`, which changes the speed of a Flow as it plays, and 0 pauses it. `flowTests(folder, world)`, from `/fake-tests`, makes a test of each Flow on a phone and on a desktop.
- On a phone the card is as wide as the screen and is used with swipes: right goes back, down puts it away, left and right go from step to step as a flow plays, up shows all steps, and a finger along the bar goes to any of them. With a keyboard, Escape goes back.
- DevTools stays above everything on the page, also a dialog or a popover the app opens after it.
- The Inspector has four tabs: Play, with the flows; Fakes, grouped by the machine they run on; Actors; and Console. `InspectorTab` is `play`, `fakes`, `actors` or `console`. A row of Actors opens its Actor in full, **Pick** opens the innermost Actor under the next tap on the page, and Console runs JavaScript in the page.
- A program with no page, such as a server or a CLI, connects its Runtime to DevTools with `connectRuntime(runtime, { name })`, from the new `@kestack/devtools-kabuki/program`. It does nothing unless DevTools' Workbench started it.
- DevTools can take your own production pages: `connect` and `kabukiRoutes` take a `token`, and `evaluate: false` refuses to run code in the page.
- The Overlay says what DevTools sees of the page, and where it dials. **Change URL** points it elsewhere, and **Retry** dials at once.
- `fakeApp(world)`, from the new `@kestack/devtools-kabuki/fake-app`, draws an app on its Fakes with the Overlay, in a built page too.
- `makeLink()` makes the page's line to DevTools as a value: give it to both `connect({ link })` and `<KabukiDevtools link={link}>`.
- The MCP tools gain `js_eval` and `kabuki_instance`. `KabukiSession` has `evaluate`, `pick`, `takeOver`, `rename`, `retry` and `dialAt`, and a `kind`, `Page` or `Program`.
- A Kabuki Session says whether its app is on fakes, `isOnFakes`.
- `actions` gives each Message the `states` that take it.

**Patch**

- A Session whose line drops is Reconnecting for 30 seconds, then Gone. A call waits up to 10 seconds for it, and a stream follows it to its new line. A page that reloads gets its name back at once.
- Code run in the page that has not settled in 10 seconds answers that it timed out.
- Nothing is recorded until the page dials DevTools or DevTools first reads the app.
- The Inspector's selected tab is marked in ink, where it had the theme's color.
