---
'@kestack/kabuki': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** the Preact and Snabbdom renderers are removed, with all subpaths under `@kestack/kabuki/preact` and `@kestack/kabuki/snabbdom`. Move those Views to React, Lit or Direct HTML. Use React or Lit for server rendering.
- **Breaking:** Stories, as npm has them, are now Flows. `Story.for` and what it made, `FakeWorld.make(fakes, { stories })`, `world.stories`, `FakeWorld.Playing` and `Story.control` are gone. Write what a person does with `Flow`, pass it as `{ flows }`, and use `fake.do.Control(payload)` for a control. How is in `docs/flows.md`.
- **Breaking:** `Story`, from `@kestack/kabuki/fake`, is a new thing under the old name: it tests one Actor's logic alone.

**Minor**

- Direct HTML is a new browser renderer with typed HTML and SVG, keyed Child Views and client routing, from `@kestack/kabuki/direct/html` and `@kestack/kabuki/direct/html/routing`.
- `Story` tests one Actor's logic with no Worker or Command run. `Story.make` gives a cursor to `send`, `resolve` what a Worker or Command reports, and check what was emitted. `Story.check` runs generated Stories against an `invariant` and shrinks a failing one. `Story.explore` tries every Story up to a `depth` and gives the shortest failing one.
- A root Instance may take Props: `Runtime.make` and `Runtime.scoped` take `props` and `emitted`, and `runtime.setProps(props)` hands the root new ones.
- A FakeWorld holds Machines: sets of Fakes apart, whose services `world.machine(name)` gives to the programs that run on that Machine.
- `Fake.until(state, holds)` waits until the Fake's state holds: a reply held back until a control lets it go.
- `Flow` is what a person does with the app, from opening it, played in full on its Fakes: at once, as a test, or at a speed to watch. `Flow.make` takes a list: how the app opens, then its steps. `Flow.place` names where the app is and its `step` one interaction from there, so a step that can't follow throws as the flow is made. `Act` is what a step does: `click`, `hold`, `type`, `choose`, `paste`, `drop`, `scroll`, `waitFor` and `on`. A flow holds no delay: watched at a speed, the app opens at once, and text is typed in three parts at most. `Flow.play` tells its `onTouch` what each act of a person seeks, goes to, presses, types into and leaves, and waits for it, so whoever shows the hands sets their pace. `onProgress` tells each step as it begins, and as `isDone` once all it must show is there. `FakeWorld.make` takes them as `flows`, in groups. An opening's `starts` says how things are as the app opens, such as `Ada signed in, one Computer`, for DevTools to show. `Locator` finds something on the screen as a person does, by `role`, `label` or `text`, and an act touches only what a person could: one of it, not disabled, not `inert`, and with nothing over it. What is out of sight is scrolled to first, with a `wheel` event as a person's scroll has.
- `Flow.states(name, Actor, { at, states })` shows one Actor in each state it can be in: a list of names, each with what differs in its `model`, `state`, `props` or `children`. The app opens once, and then only that Actor changes, so each change moves as it does in the app. They stand among the flows, and are tested with them. `Snapshot.put` gives one Instance of a Snapshot other values, and `seek` takes `answers`, so that what is Sent in a drawn Snapshot is played with no work.
- `Flow.happy` makes a Flow on the happy path, and `Flow.list` says so with `isHappy`.
- `Flow.play` takes `fromAct`, to begin at one act of a Step. `Flow.list` says with `waits` which acts only wait, and names a control by the `title` or the `description` of its payload.
- A Fake gives a typed step for each control under `fake.do`.
- An app on fakes has one clock: what its Fakes and servers sleep on follows the speed a Flow plays at. `Runtime.make` takes a `clock`.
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
- A read of a long list costs much less when little of it changed: what it sets is compared by Effect's `Equal`, which skips every part that is the same object, and no longer written out as JSON.
- Plain structs, lists and unions are checked against their Schema faster, with the same answers and errors.
