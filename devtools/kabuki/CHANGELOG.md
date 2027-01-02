# @kestack/devtools-kabuki

## 0.0.20

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`, and `@kestack/use-gesture`, a new peer.
  - **Breaking:** DevTools no longer draws anything over a real app: `KabukiDevtools` and its drawer are gone. Take it out, and keep `connect`. Over an app on its fakes, `fakeApp` draws a floating button, also shown and hidden with `Ctrl /`, that opens the app's Flows and nothing else. Agents read the rest with the `kabuki_*` tools.
  - **Breaking:** `./devtools` exports `Flows` and `FlowsView`, which take a `KabukiSession` and `FlowNotes`, in place of `Devtools`, `DevtoolsView`, `DEVTOOLS_BUTTON`, `Shown`, `Page` and `Kept`. `remote` is `remoteKabukiSessionLayer`, `recorderOf` is `startRecorder`, and `askingFor` is gone.
  - **Breaking:** Stories are now Flows, as in Kabuki. The MCP tools `kabuki_stories`, `kabuki_play` and `kabuki_render` are gone: use `flows_list` and `flows_test` of `@kestack/devtools`. In `KabukiSession`, `flows` and `playFlow` take the place of `stories` and `play`, `StoryRefused` is `FlowRefused`, and `ListedStory` is `ListedFlows`.
  - **Breaking:** `kabukiRoutes` no longer builds its own Sessions: provide `kabukiSessionsLayer` once.
  - **Breaking:** DevTools takes only a page on this computer, a page from `pageOrigins`, or one with the `token`. Any other is refused with 403. It also refuses a page built with an older or newer protocol, so update this package in the app and DevTools together.
  - **Breaking:** DevTools no longer renames a page whose name is taken. The page is told `Taken`, does not connect, and may take the name over or use a new one.
  - **Breaking:** a production build dials DevTools only when the page is opened with `?devtools=<token>`.

  **Minor**

  - The Flows are a card of one size in place of the button, with the app dimmed under it, in groups as deep as the app has them, all folded at first. Tap one to see its steps and play from any of them, or ▶ to play it, or a whole group one after another. As soon as one plays the card shrinks to a small player just above the button, with the whole app in sight: one line says the step, ticks it off as it ends and slides to the next, and back, pause, forward and the speed are under it. Tap the line for a list of all steps that stays open while it plays. It opens to the card and back. **Next** and **Autoplay** go on to the flow after it. The button, the player and the card have the opposite colour of the app. A flow plays at once or at 0.5 to 3 times its real speed. A cursor glides to each button and field it touches, presses it so that it sinks, and types any text within 1.5 seconds, in three parts at most; what is out of sight is scrolled to. What is new on the screen gets time to be read before the next act. **Sounds** makes the clicks and typing heard, off until turned on. `KabukiSession` has `flowSound` and `setFlowSound` for it. **New flow** and **Add step** put one together from only what may happen next.
  - `KabukiSession` has `setFlowSpeed`, which changes the speed of a Flow as it plays, and 0 pauses it. `flowTests(folder, world)`, from `/fake-tests`, makes a test of each Flow on a phone and on a desktop.
  - **States**, a tab beside Flows, a swipe away on a phone, has an app's component states. They play one after another, over and over, with nothing else on the screen changing. They play in the same small player: go to one and it stays, **Play** goes on from there. The component can be used by hand meanwhile.
  - On a phone the card is a sheet from the bottom: a swipe right goes back, and one down puts it away. With a keyboard, Escape goes back.
  - DevTools stays above everything on the page, also a dialog or a popover the app opens after it.
  - **Changed**, on top of the list, has the Flows an agent flagged with DevTools' `flows_build`, in their groups, each ticked off once it was watched and passed, or by hand. A built fake page reads them from `flows.json`, `NotedFlows`.
  - The app can't be used by hand while a Flow plays, so a stray tap never sends it the wrong way. **Stop**, beside Forward, ends the Flow where it is and gives the app back.
  - **Forward** does one action of a Flow and pauses, and **Back** goes to before the last one. Each step unfolds into its actions, also while it plays, and a tap on one plays from it. The small player says the action under the step. `playFlow` takes `fromAct` and `until`, and `setFlowSpeed` takes `until`: where it then stands still.
  - **Happy path**, at the top right of the Flows, lists only those made with `Flow.happy`, all unfolded, to see or play them in one go.
  - `KabukiPanel` draws a running app's Actors and a console in two tabs, where a page puts it. A row of Actors opens its Actor in full, **Pick** opens the innermost Actor under the next tap on the page, and Console runs JavaScript in the page.
  - A program with no page, such as a server or a CLI, connects its Runtime to DevTools with `connectRuntime(runtime, { name })`, from the new `@kestack/devtools-kabuki/program`. It does nothing unless DevTools' Workbench started it.
  - DevTools can take your own production pages: `connect` and `kabukiRoutes` take a `token`, and `evaluate: false` refuses to run code in the page.
  - `fakeApp(world)`, from the new `@kestack/devtools-kabuki/fake-app`, draws an app on its Fakes with its Flows over it, in a built page too.
  - `makeLink()` makes the page's line to DevTools as a value, to give to `connect({ link })`.
  - The MCP tools gain `js_eval` and `kabuki_instance`. `KabukiSession` has `evaluate`, `pick`, `takeOver`, `rename`, `retry` and `dialAt`, and a `kind`, `Page` or `Program`.
  - A Kabuki Session says whether its app is on fakes, `isOnFakes`.
  - `actions` gives each Message the `states` that take it.

  **Patch**

  - A Session whose line drops is Reconnecting for 30 seconds, then Gone. A call waits up to 10 seconds for it, and a stream follows it to its new line. A page that reloads gets its name back at once.
  - Code run in the page that has not settled in 10 seconds answers that it timed out.
  - A page without fakes no longer loads the code that plays Flows.
  - Nothing is recorded until the page dials DevTools or DevTools first reads the app.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`2a3dde1`](https://github.com/pkishorez/monorepo/commit/2a3dde147ca98d0ffac2954229a4355a079aab10), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/kabuki@0.0.9
  - @kestack/use-gesture@0.0.9
  - @kestack/web-platform@0.0.9

## 0.0.19

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`b7d0b76`](https://github.com/pkishorez/monorepo/commit/b7d0b7610a1f878f279ab0aa79be0ede095c3c0d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
  - It is marked free of side effects, CSS aside, so a production build drops it when `connect` is only called under `import.meta.env.DEV`: about 38 KB gzipped less in Bexify.

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/kabuki@0.0.7
  - @kestack/web-platform@0.0.8

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - First release on npm. `@kestack/devtools-kabuki` connects a Kabuki app to DevTools, and shows DevTools in a drawer over the app.

  **Minor**

  - `/app`: `connect` is an Attachment that dials DevTools. `KabukiDevtools` puts DevTools in a drawer over a running app, and `KabukiPanel` draws the same where you place it. It is loaded apart from the app, and leaves the app untouched.
  - The Outline shows the app's Actors as a tree. Each says how many of its actions can run now and opens them, and can have a box drawn around it on the page. Give a Message a `title` for its button to read well.
  - Give `connect` and the drawer a `FakeWorld` to run its Fakes' controls, play its Stories and start everything over.
  - Remote says whether DevTools sees the app, and opens its page there.
  - `/styles.css` is the drawer's styles: import it after the Web Platform's.
  - `/devtools` is what the DevTools app and server are built on: `KabukiSession`'s calls, `remote`, `kabukiRoutes`, and `Devtools`, the drawer's Actor. An app DevTools itself serves connects with no `url`.
  - A Kabuki Session that stops answering stays in `/kabuki/sessions`'s `watch` for a minute with its `leftAt`, unless it comes back. `list` and the MCP tools still give only those that answer.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/web-platform@0.0.7

## 0.0.16

### Patch Changes

- Updated dependencies [[`b9743d7`](https://github.com/pkishorez/monorepo/commit/b9743d7e3b0940f20c83c1e97f335ff4c61c7a79), [`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497), [`0346a01`](https://github.com/pkishorez/monorepo/commit/0346a012e50c4c35fabfc9b7a831f91f1469650a), [`58b7d35`](https://github.com/pkishorez/monorepo/commit/58b7d354746d54cbea5dcd123ed3f7e7b8cbe321), [`3944cfc`](https://github.com/pkishorez/monorepo/commit/3944cfc821de6202a60dda1b8c9ed40e18ab7de0), [`db868c4`](https://github.com/pkishorez/monorepo/commit/db868c49075e09bf97c3e35bee7a335d5eb359fb)]:
  - @kestack/web-platform@0.0.6
  - @kestack/kabuki@0.0.5
