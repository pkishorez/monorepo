---
'@kestack/kabuki': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** the Preact and Snabbdom renderers are removed, with all subpaths under `@kestack/kabuki/preact` and `@kestack/kabuki/snabbdom`. Move those Views to React, Lit or Direct HTML. Use React or Lit for server rendering.
- **Breaking:** Stories are now Scenes. Import `Scene` from `@kestack/kabuki/fake` in place of `Story`, and rename the types the same way. `FakeWorld.make(fakes, { stories })` is `{ scenes }`, `world.stories` is `world.scenes`, and a Report lists `scenes`. Move each Actor's `stories/` folder to `scenes/`, exporting `scenes`.
- **Breaking:** an opening, each entry of the list given to `FakeWorld.make`, is written with `scene.opens(name, options)`. A plain `scene(…)` there, or `scene.opens` below the top, fails when the world is made.
- **Breaking:** `Story.control` is `Step.control`, with the same arguments.
- **Breaking:** `Scene.list(world)` and `Scene.details(world)` take the world in place of its openings: pass `world`, not `world.scenes`. Each entry and each Report has a `kind`, `app` or `isolated`.
- **Breaking:** `Story`, from `@kestack/kabuki/fake`, is a new thing under the old name: it tests one Actor's logic alone.

**Minor**

- Direct HTML is a new browser renderer with typed HTML and SVG, keyed Child Views and client routing, from `@kestack/kabuki/direct/html` and `@kestack/kabuki/direct/html/routing`.
- `Story` tests one Actor's logic with no Worker or Command run. `Story.make` gives a cursor to `send`, `resolve` what a Worker or Command reports, and check what was emitted. `Story.check` runs generated Stories against an `invariant` and shrinks a failing one. `Story.explore` tries every Story up to a `depth` and gives the shortest failing one.
- A Scene can act on and check the screen: `Step.click(locator)` and `Step.type(locator, text)`, and `see`, a list of Locators and their checks. What is `inert` can't be clicked, as a person couldn't. `Locator` finds by `role`, `label` or `text`. `Scene.headless` takes `screen` to draw on a DOM, such as jsdom.
- `scene.isolated(name, …)` mounts one Actor alone, with the Input and Props given and its Emits recorded. `scene.props` hands it new Props, `emitted` checks its Emits, and `Scene.for(Actor, { view })` lets a browser draw it alone.
- A root Instance may take Props: `Runtime.make` and `Runtime.scoped` take `props` and `emitted`, and `runtime.setProps(props)` hands the root new ones. `AppRuntime.reopen({ alone })` draws one Actor in place of the app's root.
- A FakeWorld holds Machines: sets of Fakes apart, whose services `world.machine(name)` gives to the programs that run on that Machine.
- `Fake.until(state, holds)` waits until the Fake's state holds: a reply held back until a control lets it go.
- `Move` says what may happen now, from wherever the app is: `Move.for(Actor, (self, world) => […])` gives the Moves possible, `Move.possible` lists them and `Move.play` plays one at a speed. `FakeWorld.make` takes them as `moves`.
- `Flow` is what a person does with the app, from opening it, played in full on its Fakes: at once, as a test, or at a speed to watch. `Flow.make` takes a list: how the app opens, then its steps. `Flow.place` names where the app is and its `step` one interaction from there, so a step that can't follow throws as the flow is made. `Act` is what a step does: `click`, `hold`, `type`, `waitFor` and `on`. A flow holds no delay: watched at a speed, each step has a short rest before it. `FakeWorld.make` takes them as `flows`, in groups. Scenes and Moves still work, and go in a later release.
- An app on fakes has one clock: what its Fakes and servers sleep on follows the speed a Flow plays at. `Runtime.make` takes a `clock`.
- `Step` holds what Scenes and Moves are made of: `click`, `type`, `control`, `on` for a Machine's Fake, and `gap`, which only a Move has. A Fake gives a typed step for each control under `fake.do`, and its state in a world with `fake.now`.
- An app given `startsFresh` in `View.app` starts from init at each mount.
- A service worker tells every open page how far it has downloaded a newer build: the page's Status gains `UpdateDownloading` and `UpdateFailed`. `versionOf` asks a worker which build it holds, with each file's size, `builtAt` and `downloadedAt`, and `pwaClient` is the page's one PWA client as an Effect. Start's `pwaWritten` tells a platform what the PWA build wrote.
- `pwa({ reset })` is a number to raise when a broken version is stuck on devices. Each one then clears what the app keeps on it, all but its cookies, and opens the new version, once.

**Patch**

- An app opens while its service worker can't be downloaded. The page no longer waits for the browser to register it, which could take for ever.
- A new version no longer stops arriving in Safari after a page is reloaded while it loads. The page no longer checks for an update as it opens, since the browser does.
- A Route's path for text that holds a lone surrogate, such as `'\uD800'`, is written with `\uFFFD` in its place, and no longer throws "URI malformed".
- An app no longer opens blank after an update that came in the middle of a deploy: the service worker refuses a page the site answers in place of a script, and keeps the version before. One already saved that way is downloaded again.
- A keyed Child whose key holds a lone surrogate, such as `'\uD800'`, no longer stops the Runtime with "URI malformed". Every other key is written as before, so saved Snapshots keep working.
- In `vite dev`, Start works beside a plugin that takes Vite's `ssr` environment, such as Cloudflare's, and the App Shell no longer flashes unstyled while the page loads.
- Each Instance and its subscriptions use less memory and time: what they need is made when first used.
- Plain structs, lists and unions are checked against their Schema faster, with the same answers and errors.
- In a Scene, the name `Locator.role` finds something by leaves out what is `aria-hidden` in it, as a screen reader does. What is kept closed, `inert` and `visibility: hidden`, is not found at all. Finding things on the screen is several times faster in jsdom.
