---
'@kestack/devtools-kabuki': patch
---

A Scene can mount one Actor alone, and act on and check the screen. Breaking.

- `scene.isolated(name, { input, props, steps, expect, see, emitted, next })` mounts a non-root Actor alone, the root of a Runtime of its own on the Fake World, with the Input and Props given and its Emits recorded. It goes at the top of a Child's own list: inside the app `scene.child` skips it, and the world keeps every one it reaches. Its id is `<Actor>:<slug>/…`. Making the world fails, naming the Scene, when one is in the root's list or below the top of a Child's list. Playing one whose tree needs a Capability the world does not give fails, naming it.
- New steps: `scene.props(props)` hands the Actor mounted alone new Props; `scene.click(locator)` and `scene.type(locator, text)` act on the screen. New checks beside `expect`: `see`, a list of Locators and their checks, and `emitted`, the Emits the Actor mounted alone must have made, in order.
- `Locator` is exported from `@kestack/kabuki/fake`: `Locator.role(role, { name })`, `Locator.label(text)`, `Locator.text(text)`, with `.disabled()`, `.absent()`, `.hasText(text)` and `.hasValue(value)`.
- `Scene.list(world)` and `Scene.details(world)` take the world in place of its openings: pass `world`, not `world.scenes`. Each entry, and each Report and `ReportScene`, has a `kind`, `app` or `isolated`.
- A Stage has an optional `screen`, and `open` takes an Actor to open alone. `Scene.headless` takes `screen: { element, draw }` to draw on a DOM, such as jsdom; without one, view steps and `see` fail with "needs a screen: play it in the browser". `Scene.stage` uses the page's `document`.
- `Runtime.make` and `Runtime.scoped` take `emitted`, told each thing the root Emits.

Isolated Scenes play in the browser, and DevTools shows how each Scene went.

- `Scene.for(Actor, { view })` takes the Actor's View, for a browser to draw it alone. `Scene.stage` plays an isolated Scene by opening its Actor alone in place of the app's root, drawn with that View; without one it fails with "give Scene.for(Account, { view }) to draw it alone". Headless is unchanged.
- `AppRuntime.reopen({ alone: { actor, view, input, props, emitted } })` makes and draws a Runtime of that Actor in place of the app's root, its Attachments still attached; a reopen without `alone` draws the app again. `before` now runs on the services the reopen built. `Drawing` has an optional `view`, and each renderer draws its root with it when given.
- DevTools' Scenes drawer groups the Scenes under **App** and **Actors**, each Actor's isolated Scenes under its name, and marks a played row ✓ or ✗, with the reason under a ✗.
- `kabuki_scenes` lists each Scene under its kind, `app` or `isolated`; `kabuki_play` plays both.
- A Fake App's screens list each Actor's isolated Scenes under **Actors**, after the app's.

Stories are now Scenes, and an opening is written with `scene.opens`. Breaking.

To move an app:

- Import `Scene` from `@kestack/kabuki/fake` in place of `Story`: `Scene.for`, `Scene.control`, `Scene.list`, `Scene.details`, `Scene.play`, `Scene.stage` and `Scene.headless` work as before. The types are renamed the same way: `Scene`, `SceneOf`, `SceneOptions`, `SceneSend`, `SceneChild`, `SceneRoute`, `ChildScenes`, `ListedScene`, `SceneDetails` and `ReportScene`.
- Write each opening, each entry of the list given to `FakeWorld.make`, with `scene.opens(name, options)`. Making the world fails, naming the Scene, when an entry is a plain `scene(…)`, or when `scene.opens` is used below the top.
- `FakeWorld.make(fakes, { stories })` is `{ scenes }`, and `world.stories` is `world.scenes`. A Report lists `scenes`, and its failure names its `scene`.
- Move each Actor's `stories/` folder to `scenes/`, exporting `scenes`, and `tests/stories.test.ts` to `tests/scenes.test.ts`. In `monoverse.json`, the exception from `**/stories/**` is from `**/scenes/**`.
- In DevTools, the Stories drawer is Scenes, the MCP tools `kabuki_stories` and `kabuki_get_fake_app_stories` are `kabuki_scenes` and `kabuki_get_fake_app_scenes`, `devtools kabuki --shots --story` is `--scene`, and `KabukiSession.stories` is `scenes`, failing with `SceneRefused`.

The drawer is now the Panel, with three tabs: Scenes, World and Inside, and Remote over the app in its page.

- Scenes: each opening is a card with the Scenes that follow it; a row plays its Scene, and the Scene last played is marked. Playing one opens the app anew on fresh Fakes.
- World: each Fake is a card with its state as `key: value` lines and its controls, drawn from what each takes: a button, `true` and `false`, one button per option, or Send… with a Dialog.
- Inside (was the Outline): each row has its State, a target that draws the box, and `n/m`, which opens the Actor's actions in two groups, Now and Not now, each Not now saying which State takes it.
- Isolated Scenes are left out in a page: `scenes()` lists none, `play` refuses one with `SceneRefused`, and the Panel has no **Actors** section. They play only headless, in a test. `kabuki_scenes` lists Scenes as one tree.
- Scenes shows when the app has Scenes, and World when its Fakes run; each on its own.
- `Devtools`' Input `tab` is now `scenes`, `world`, `inside` or `remote`. A kept `outline` tab falls back to the first tab.
- `askingFor(page, name, { embedded: true })` adds `kabuki-embedded=1`; there `KabukiDevtools` draws no Panel, and `connect` still dials DevTools.
- `actions` gives each Message the `states` that take it, when not every State does.
- The Panel shows a spinner in place of its tabs until it has heard the app's Scenes, World and Inside, so no tab appears late. Its tabs use the `highlight` look.
- The Panel and a Remote Session dial again at once when the app is not there yet, then back off to every 2 seconds, so the Panel beside a new page connects in a moment.
