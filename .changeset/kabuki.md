---
'@kestack/kabuki': patch
---

**Fix**

- A keyed Child whose key holds a lone surrogate, such as `'\uD800'`, no longer stops the Runtime with "URI malformed". Its Path writes the lone surrogate as `%uD800`, so any string key round-trips through a Path. Every other key is written as before, so saved Snapshots and DevTools ids keep working.

`Fake.until(state, holds)` waits, in a Fake's Layer, until the Fake's state holds, and gives it: a reply held back until a control lets it go.

**Breaking:** a Scene can mount one Actor alone, and act on and check the screen.

- `scene.isolated(name, { input, props, steps, expect, see, emitted, next })` mounts a non-root Actor alone, the root of a Runtime of its own on the Fake World, with the Input and Props given and its Emits recorded. It goes at the top of a Child's own list: inside the app `scene.child` skips it, and the world keeps every one it reaches. Its id is `<Actor>:<slug>/…`. Making the world fails, naming the Scene, when one is in the root's list or below the top of a Child's list. Playing one whose tree needs a Capability the world does not give fails, naming it.
- New steps: `scene.props(props)` hands the Actor mounted alone new Props; `scene.click(locator)` and `scene.type(locator, text)` act on the screen. New checks beside `expect`: `see`, a list of Locators and their checks, and `emitted`, the Emits the Actor mounted alone must have made, in order.
- `Locator` is exported from `@kestack/kabuki/fake`: `Locator.role(role, { name })`, `Locator.label(text)`, `Locator.text(text)`, with `.disabled()`, `.absent()`, `.hasText(text)` and `.hasValue(value)`.
- `Scene.list(world)` and `Scene.details(world)` take the world in place of its openings: pass `world`, not `world.scenes`. Each entry, and each Report and `ReportScene`, has a `kind`, `app` or `isolated`.
- A Stage has an optional `screen`, and `open` takes an Actor to open alone. `Scene.headless` takes `screen: { element, draw }` to draw on a DOM, such as jsdom; without one, view steps and `see` fail with "needs a screen: play it in the browser". `Scene.stage` uses the page's `document`.
- `Runtime.make` and `Runtime.scoped` take `emitted`, told each thing the root Emits.

A root Instance may take Props, so any Actor can run as the root of its own Runtime, as a test or a tool needs.

- `Runtime.make` and `Runtime.scoped` take `props` beside `input`, required when the root's Actor declares Props, live and in `mode: 'snapshot'`.
- `runtime.setProps(props)` hands the root new Props, as a parent hands a Child new ones: its Children and Workers follow, and none of its rules runs.

Isolated Scenes play in the browser, and DevTools shows how each Scene went.

- `Scene.for(Actor, { view })` takes the Actor's View, for a browser to draw it alone. `Scene.stage` plays an isolated Scene by opening its Actor alone in place of the app's root, drawn with that View; without one it fails with "give Scene.for(Account, { view }) to draw it alone". Headless is unchanged.
- `AppRuntime.reopen({ alone: { actor, view, input, props, emitted } })` makes and draws a Runtime of that Actor in place of the app's root, its Attachments still attached; a reopen without `alone` draws the app again. `before` now runs on the services the reopen built. `Drawing` has an optional `view`, and each renderer draws its root with it when given.
- DevTools' Scenes drawer groups the Scenes under **App** and **Actors**, each Actor's isolated Scenes under its name, and marks a played row ✓ or ✗, with the reason under a ✗.
- `kabuki_scenes` lists each Scene under its kind, `app` or `isolated`; `kabuki_play` plays both.
- A Fake App's screens list each Actor's isolated Scenes under **Actors**, after the app's.

**Breaking:** Stories are now Scenes, and an opening is written with `scene.opens`.

To move an app:

- Import `Scene` from `@kestack/kabuki/fake` in place of `Story`: `Scene.for`, `Scene.control`, `Scene.list`, `Scene.details`, `Scene.play`, `Scene.stage` and `Scene.headless` work as before. The types are renamed the same way: `Scene`, `SceneOf`, `SceneOptions`, `SceneSend`, `SceneChild`, `SceneRoute`, `ChildScenes`, `ListedScene`, `SceneDetails` and `ReportScene`.
- Write each opening, each entry of the list given to `FakeWorld.make`, with `scene.opens(name, options)`. Making the world fails, naming the Scene, when an entry is a plain `scene(…)`, or when `scene.opens` is used below the top.
- `FakeWorld.make(fakes, { stories })` is `{ scenes }`, and `world.stories` is `world.scenes`. A Report lists `scenes`, and its failure names its `scene`.
- Move each Actor's `stories/` folder to `scenes/`, exporting `scenes`, and `tests/stories.test.ts` to `tests/scenes.test.ts`. In `monoverse.json`, the exception from `**/stories/**` is from `**/scenes/**`.
- In DevTools, the Stories drawer is Scenes, the MCP tools `kabuki_stories` and `kabuki_get_fake_app_stories` are `kabuki_scenes` and `kabuki_get_fake_app_scenes`, `devtools kabuki --shots --story` is `--scene`, and `KabukiSession.stories` is `scenes`, failing with `SceneRefused`.

`Story`, from `@kestack/kabuki/fake`, tests one Actor's logic alone, pure, in the shape of Effect UI's `Story`.

- `Story.make(Actor, { input, props })` mounts the Actor as its parent would and gives a cursor: `send`, `resolve` what a running Worker, named by its key for an `each`, or Command reports, `props`, `childEmit` for a Child, `expectRunning`, `emitted`. No Worker or Command runs. When the test ends, an Emit not acknowledged, or a Command neither resolved nor acknowledged, fails it. `Story.start` is the same cursor with no end check.
- `Story.check` runs generated Stories, checking an `invariant` and each `transition`, and shrinks a failing one into Story steps.
- `Story.explore` tries every Story up to a `depth`, breadth first, and throws the shortest failing one as Story steps. With no `messages`, it sends every Message in the Shape. It returns `{ states, closed }`, and throws when more than `states` records are reached.
- `Story.check` runs on an Actor with no Messages: it makes only the moves there are, Props, Workers and Commands, and with none it checks the `invariant` on the mount.
- A function given for `workers` or `commands` is typed by the Actor's Messages, so `(key) => [{ _tag: 'Removed', … }]` needs no `as const`.

A service worker tells every open page how far it has downloaded a newer build, and answers which build it holds with each file's size. The page's Status gains `UpdateDownloading` and `UpdateFailed`, `versionOf` asks a worker its version, and `pwaClient` is the page's one PWA client as an Effect.

A worker says when its build was built and when its last file was saved: the `kabuki:version` answer and `versionOf` carry `builtAt` and `downloadedAt`. Start's `pwaWritten` tells a platform what the PWA build wrote, once the worker is written. `commandReply.version` takes one object.

In `vite dev`, Start draws pages in its own server environment, so it works beside a plugin that takes Vite's `ssr` environment, such as Cloudflare's: Auth's pages failed with "ssrLoadModule requires the 'ssr' environment to be a runnable environment". The App Shell it draws in dev now links the app's stylesheets, as a build does, so it no longer flashes unstyled while the page loads.

A FakeWorld holds Machines: sets of Fakes apart, each named `<machine>.<fake>`, whose services `world.machine(name)` gives to the programs that run on that Machine. Connect's fake world runs one Launcher and Connect server for each Computer this way.

`Fake.group` makes one thing a person would name, such as a computer, out of several Fakes: what it shows of their states, and controls of its own, each made with `Fake.steps` of theirs. `FakeWorld.make(fakes, { groups })` shows and runs only those; the Fakes behind them stay out of sight in DevTools and in Scenes.

An app no longer opens blank after an update that came in the middle of a deploy: the service worker refuses a page the site answers in place of a script, and keeps the version before. One already saved that way is downloaded again.

In a Scene, the name `Locator.role` finds something by leaves out what is `aria-hidden` in it, as a screen reader does.
