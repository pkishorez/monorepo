---
'@kestack/devtools-kabuki': patch
---

**Breaking:** a Scene can mount one Actor alone, and act on and check the screen.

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

**Breaking:** Stories are now Scenes, and an opening is written with `scene.opens`.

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
- `actions` gives each Message the `states` that take it, when not every State does.
- The Panel shows a spinner in place of its tabs until it has heard the app's Scenes, World and Inside, so no tab appears late. Its tabs use the `highlight` look.
- The Panel and a Remote Session dial again at once when the app is not there yet, then back off to every 2 seconds, so the Panel beside a new page connects in a moment.

**Breaking:** the Panel is now the Overlay over the app, with the Inspector inside it.

- `KabukiDevtools` draws the Overlay. On a phone it has no button: a three-finger swipe up from the bottom quarter of the screen opens it over the whole screen, and only its × or Escape closes it. On a desktop `Ctrl /` opens and closes it, or the keys given as `shortcut` (`mod+shift+d`; `mod` is Ctrl or ⌘); `button: true` adds a button in the corner. It is a column on the right the page makes room for, dragged or arrowed wider. Whether it is open, its width and its tab are kept under `storageKey`. Its header says what DevTools sees of the page, and offers **Take over** or **Use a new name** when another tab has the name.
- The Inspector has four tabs: Actors, Scenes, World and Console, with Scenes and World only on fakes. Actors is the tree; a row opens its Actor in full, its State, Model, Props, Workers and actions Now and Not now, as a page on a phone and beside the tree on a desktop. **Pick** opens the innermost Actor under the next tap on the page. Console runs JavaScript in the page and lists what it returned or threw; ↑ and ↓ recall what ran.
- `KabukiPanel` draws the Inspector where it is put.
- `./devtools` exports `Inspector`, `InspectorView` and `InspectorTab` in place of `Devtools`, `DevtoolsView`, `DEVTOOLS_BUTTON`, `Shown`, `Page` and `Kept`. The Inspector's Input is `{ tab, wide }`: `wide` is `page` or `panel`, as a Stack's. It Emits `Switched` with the tab, so its parent can keep it.
- `KabukiSession` has `pick()`, answered `{ address }` with the Actor tapped, or `null` when the tap is cancelled, in the page and over the `pick` RPC.
- `evaluate` answers `{ error: { message: 'timed out after 10 s' } }` when the code has not settled in 10 seconds.
- The Link is a value: `makeLink()` from `./app` makes one; give it to both `connect({ link })` and `<KabukiDevtools link={link}>` for the Overlay to show what DevTools sees. `inPage(app, world, link)` takes it too. Without one, the Overlay's Link is Off.

DevTools can take the owner's own production pages, and the Overlay says where it dials.

- **Breaking:** in development `connect` dials `http://localhost:14400`, not the page's own `/__devtools`. An app that relied on the forward by default keeps it with `url: '/__devtools'`.
- The Overlay's header has **Change URL**, a Dialog with a URL and a token kept per app in `localStorage`, and **Use default**. While nothing answers it says "DevTools isn’t running at <url>." with **Retry**, which dials at once. Connected shows the name and the URL. The header keeps one height in every state.
- Order: the `url` and `token` given to `connect`, the switch's token, what Change URL kept, the default.
- A production build (`import.meta.env.PROD`) dials only when the page is opened with `?devtools=<token>`; the token is kept for the tab in `sessionStorage` and taken out of the address. Without it the Link is `SwitchedOff`.
- `connect` takes `token`, sent as `?token=`. `kabukiRoutes` takes `token`, refusing a dial without it with 403 before the upgrade, read from `?token=` or `authorization: Bearer`, compared in constant time; and `evaluate: false`, which refuses `evaluate` and `js_eval`.
- `KabukiSession` has `retry()` and `dialAt({ url?, token? })`; `Link` has `url` and the status `SwitchedOff`. The Off line reads "Not connected to DevTools."

The Inspector draws the Actor tree as a table, Actor, State and Actions in aligned columns with a header row where there is room, and an Instance as cards of aligned keys and values, Model and Props folding past two levels, each with a copy button, and Workers as a table.

**Breaking:** the page's line to DevTools is an Actor, DevTools takes only allowed origins and pages of its own protocol, and the package is ready for the Workbench.

- `makeLink()` makes a Runtime of the new `Tab` Actor; `KabukiLink` is that Runtime. Its States are Off, Choosing, SwitchedOff, Looking, Connected, Unreachable, Refused, Taken and TakenOver. A line that never opened is Unreachable and dialed again after half a second, doubling up to ten; only a live page holding the name makes a page Taken. `Link` has the statuses `Unreachable` and `Refused` and a `reason`.
- `/kabuki/connect` with no `token` takes only a page on this computer (`localhost`, `127.0.0.1`, `[::1]`, any port), a page from `pageOrigins` (`https://*.example.com` for any subdomain), or a process with no `Origin` on this computer; any other is refused with 403 before the upgrade. `kabukiRoutes` takes `pageOrigins`.
- A page dials with `protocol`. DevTools refuses an older or newer one with `PageOlder` or `PageNewer`, and the Overlay says to reload or update. `TabRpcs.named` is `held({ devtools? })`: DevTools never renames a page.
- A ping answered with a defect no longer counts as an answer. A dial that fails inside DevTools is hung up, not answered `Taken`; `KabukiSessions.dial` may answer `Failed`.
- `kabukiRoutes` needs `KabukiSessions` and no longer builds its own: provide `kabukiSessionsLayer` once. `./devtools` exports `KabukiSessions`, `kabukiSessionsLayer` and `remoteKabukiSessionLayer` (`remote` stays, as its old name). `KabukiSessions.waitFor(name, timeout)` waits until a name is Connected, or fails with `KabukiSessionNotFound`.
- The Recorder starts when `connect` dials, or when DevTools first reads the app; importing `./app` records nothing, and a production build that never dials records nothing. `recordMounted` is gone.
- `connect`'s options are `url`, `name`, `environment`, `token`, `world` and `link`; `TabOptions`, `tab`, `chooseTarget`, `deviceStorage` and `tabStorage` are no longer exported from the server door.

A page dials DevTools through its own site, at `/__devtools`, by default, so a page on a tunnel or a phone connects with nothing to set; Change URL still points it anywhere else.

In a production build the Overlay stays away, with no shortcut, swipe or code loaded, until the page is opened with `?devtools=<token>`, the same switch that lets it dial.

A program with no page, such as a server or a CLI, connects its Runtime to DevTools: `connectRuntime(runtime, { name })` from the new `@kestack/devtools-kabuki/program`. It does nothing unless `KABUKI_DEVTOOLS_URL` and `KABUKI_DEVTOOLS_INSTANCE` are set. A Kabuki Session has a `kind`, `Page` or `Program`; `kabuki_sessions` says which, and takes `within` to list those of one place.
