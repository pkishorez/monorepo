---
name: connect-plugin-creator
description: Build or review a self-contained Connect plug-in, including its server, actions, mobile UI, sync, downloads and setup.
---

Read [Connect rules](../../../apps/connect/AGENTS.md), [Kabuki guidelines](../kabuki-guidelines/SKILL.md) and [Web Platform guidelines](../web-platform-guidelines/SKILL.md). Check the [kit](../../../apps/connect/kit/plugin/README.md) before implementing shared behaviour; its words are in [Connect's CONTEXT](../../../apps/connect/CONTEXT.md).

## The folder

A plug-in depends on Connect only through `@kestack/connect-plugin` (`.`, `/server`, `/ui`), with `@kestack/connect` as a dev dependency for `ke-connect`. `apps/connect/plugins/todos` is the smallest complete one; `library` and `local-ai-explainer` are the larger references.

```
package.json     "build": "ke-connect build", "check": "ke-connect check", "lint:release": "ke-connect release --check"
monoverse.json   preset kabuki; doors src/plugin.ts, src/actions.ts, src/tables.ts, each with its reason
releases.json    the Release log, written by ke-connect release
skill.md         what the app is and does, for its Chat's agent
src/plugin.ts    Plugin.define({ name, title, about, minCli, tables, actions, … })
src/actions.ts   Action.query / Action.mutation (with its risk) / Action.stream, shared by server and UI
src/tables.ts    std-toolkit tables, frozen versions; their snapshots in src/tests/
src/server/      index.ts: Plugin.server(def, { checks, layer, handlers }), thin handlers that ask
                 actor-<name>/ through Operations; services/<edge>/{contract,real,fake}/ for the outside
src/ui/          index.tsx: Plugin.ui(def, View, { shows, replicas, cards }); actor-<name>/ owns UI
                 state, Replica reads and optimistic mutations; services/ for UI-only edges
src/assets/      icon.svg and other shipped files
src/migrations/  dated folders, only when needed
```

Each folder keeps its tests beside the code they check (`tests/`), and every Actor its `stories/`.

## The page runs in a frame and fetches nothing

- The UI runs only inside a Hub frame. On the web it is a sandboxed `blob:` page the Hub builds from the Bundle, with no origin, cookie, storage that lasts, or network: `connect-src 'none'`. In the phone app it is an installed Local page. It is never opened on its own.
- It talks only to its Host, over the `MessagePort` the kit hands the Hub. Call the Computer with `Plugin.client(def).on(computer)` and the Collections and Mutations in `ui/replica/`; read Files through the kit's `Files`; show an image, video or audio only by the file link the Host gives. Never `fetch`, open a WebSocket, name a URL or zone, or read a cookie. Open an outside page with the kit's `Link`, and hand a file the page made to the person with `useSaveFile`.
- `ke-connect build` makes `ui.mjs` one self-starting module with every import and asset inlined, plus `ui.css`; `ke-connect check` refuses a UI a frame cannot run.
- On the web the Host says `ephemeral`: Collections live in memory for the frame's life. In the phone app it says `persistent`: they live in SQLite on OPFS. Design for both; never promise offline on the web.

## Build

- Keep local trials in `apps/connect/plugins/local-<name>`. Own code, skills, assets, dependencies and tests there. Store runtime files in the plug-in’s private data folder. Never depend on another plug-in’s internals.
- Check prerequisites at server startup with `checks`. Repair missing tools in a scoped worker, report progress with `Plugin.status`, retry safely and let existing data open immediately. Keep credentials private to the Computer, outside Files, Replica, logs and MCP.
- Share typed actions across UI and MCP. Give every Mutation its Risk (`safe`, `warning`, `danger`) and a `Card.for` when it is not `safe`. For long jobs use a Kabuki actor tree with scoped workers, stable IDs, durable checkpoints and an inspectable progress stream. Return the job ID immediately.
- Handlers never write state: each sends to the server's root Actor through an Operation and waits, bounded, for its answer.
- Make the agent real with `@kestack/ai-toolkit` (`makeClaude` and `makeAgent`): one fresh run per reply with the whole talk in the prompt, an answer in a fixed JSON schema (a question, or a plan), only the tools the job needs, and a timeout, a missing sign-in or an unreadable answer each a clear failure on the talk. Nothing is made until the person says so. Pick the model from `Plugin.models`.
- Check every program the server runs with `Plugin.hasProgram` (Claude Code, ffmpeg, npm), after widening `PATH` with `~/.local/bin` and Homebrew's folders. A native module cannot be bundled: install it once with npm into the plug-in's data folder, in the background at start, and retry on the next use.
- Persist versioned entities with StdTable, open them with `Plugin.table`, and migrate safely. Keep media with `Files.at(computer)`.
- Keep the page's data in `src/ui/replica/index.ts`, as todos does, with `Replica` from `@kestack/connect-plugin/ui`: it is the kit's own `@kestack/replica-toolkit`, so never install a second one. `Plugin.collection(name, { plugin, from: watch })` keeps each Computer's rows from a stream that answers the whole list; give every one to `Plugin.ui`'s `collections`: the rows of one not listed are deleted. Read it with `Replica.query`, whose handle is `rows.at({ computer })`.
- Write with `Replica.mutation`: `optimistic` shows the change at once, `run` calls the Computer, a failure takes it back. `commit` what the Computer answered, `upsert` the row or `remove` its id, or a saved change shows as undone when the list cannot be read right after; it never covers a newer row from the list. Read what failed with `Replica.transactions([…])`. Nothing is queued while a Computer is away: disable writing while it is not `reachable`.

## Test

- The server: `Plugin.test(def, server, { layer, computer? })` runs it in memory over the fake services you give in `layer`, and gives the typed `client`, its tools, its MCP, its `checks`, the status `lines` and the Files it wrote.
- The UI: `Plugin.layer({ collections, … })` gives an Actor or View the kit in memory over a fake Host, for its tests and Stories; pair it with a `Plugin.test` server, as todos' `src/ui/actor-todos/tests/world.ts` does.
- The tables: a `src/tests/` test with `expectTableShippable` against a committed snapshot, and `expectUpgradable` per ESchema.
- Before you finish: `pnpm -F <package> lint && pnpm -F <package> test`, then `node apps/connect/cli/bin/ke-connect.mjs check apps/connect/plugins/<name>` (types, tests, a build, and its tables against the last Release). An official plug-in that changed needs `ke-connect release -m "<what changed>"` in its folder, or its lint fails.

## Prototype first

Build the whole experience on fakes before any real backend. `apps/connect/plugins/library` and `apps/connect/plugins/local-ai-explainer` are the references.

- `src/fake.ts` makes the FakeWorld: `fakeConnect` plus the plug-in's own Controls, the server run in memory with `Plugin.test` over fake services (its `layer`), and seeded rows. Tests and the dev page both import it.
- Fakes do nothing on their own: each outside event is a Control (the agent asks, plans, fails; rendering holds, goes on, fails). Seed enough data to make every screen worth seeing.
- Give every journey and every edge case a Story, and play them all in `tests/stories.test.ts`.
- Order the openings by what the user's Computers hold, so the drawer reads as a map: one Computer online with nothing made yet, one with data (most stories hang here), several Computers (and every Computer going away, under it), then the special ways in, such as a shared link or a phone that forgot. "No Computer online" at opening is Connect's blank page, not the plug-in's, so tell it as every Computer going away after it opened.
- `dev/` holds a Vite page that mounts `page.Page` on the world with `KabukiDevtools`. Run it with `pnpm dev` (it calls `vp dev`). Open the LAN URL on a phone to feel the gestures.
- Keep storage in memory, or one JSON file in Files for live trials, until the experience is approved; design tables after that.

Gotchas:

- A Replica row cannot hold `Schema.TaggedUnion`: its `_tag` default fails the snapshot check. Use `Schema.Union` of `Schema.Struct`s with `_tag: Schema.Literal(...)`.
- Read a Replica result through its `value` (`{ _tag, value }`), not `status`: Story instances carry no `status`.
- The dev page needs `data-ui-theme` on `<html>`. Inside the Hub, the Host sets it.

## Try it live

A `local-<name>` folder runs as a real plug-in on one Computer, with no release.

1. Start a Computer on a preview: `pnpm dev:pr` from the repo (this branch must be its PR's head, deployed). It runs as `pr<N>` against `https://pr<N>-connect.kestack.dev`, with data in `apps/connect/dev/.dev/pr<N>/`. Use `pnpm dev` in `apps/connect/dev` for the local Hub instead.
2. Add the folder once, after that Computer has run once. Run it with the same env `dev:pr` gives:
   `KE_CONNECT_DEV_HOME=<repo>/apps/connect/dev/.dev/pr<N> TSX_TSCONFIG_PATH=<repo>/tsconfig.json NODE_OPTIONS='--conditions=@kestack/source --import=tsx' pnpm -F @kestack/connect exec tsx src/dev-real.ts add <abs path to local-<name>> --name pr<N>`
3. The Computer bundles it with `ke-connect build` into `dist/package` (plugin.json, server.mjs, ui.mjs, ui.css, index.html, assets/) and runs it as Version `local-<hash>`. The Hub lists it for that Computer only and frames its page from that build.
4. Updating needs nothing: every 15 seconds the running Computer hashes the folder and its linked workspace packages (not node_modules, dist or coverage). A new hash is a new Version: it builds and restarts on it. Watch `Building local-<name>` then `Preparing local-<name> local-<hash>` in its log. The Hub reframes the page on the new Version. `ke-connect update --force` is only for a release whose tables do not fit.
5. A restart wipes memory, so keep state that should survive updates in Files or tables, and pick up unfinished work on start.
6. On the phone, open the preview's URL in Safari. The installed app never shows a preview: it installs its Hub from the URL it was built with (production) and updates it itself, so nothing native needs installing for a Hub or plug-in change.
7. To put a preview build of the app itself on the phone: `SHELL_URL=<preview> pnpm -F @kestack/connect-shell mobile`, then `pnpm -F @kestack/connect-shell ios:device`, then `xcrun devicectl device uninstall app`, `install app` and `process launch` with bundle id `app.kishore.connect`. The app keeps its Hub, so changing stages means reinstalling and signing in again.

Gotchas:

- A UI build inlines imported media as data URLs, which iOS plays badly. Keep media in the server's Files and show it by the file link the Host gives.
- A change to the kit or web-platform changes the build of every released plug-in (Todos, Library), and the pre-push lint fails until each is released: run `ke-connect release -m "<what changed>"` in its folder, from a tree that holds exactly what you commit.
- The plug-in's own log is `.dev/pr<N>/share/kestack/connect/pr<N>/plugins/<name>/plugin.log`; its Files are in `data/files/` beside it.

## Fake mode

Every plug-in ships its FakeWorld and Stories in `ui.mjs`, release or local, so its stories can be played on a phone with nothing reaching a Computer.

- Give `Plugin.ui` the option `fake: { world, Stories: MiniDevtools }`, with `MiniDevtools` from `@kestack/devtools-kabuki/mini` (a dependency, not a dev one) and `world` from `src/fake.ts`. `src/ui/index.tsx` imports `../fake.ts`, so give `src/fake.ts` a door in `monoverse.json`.
- `src/ui/styles.css` needs `@source '../../node_modules/@kestack/devtools-kabuki/src/mini';`, and `dev/styles.css` the same from `dev/`, or the drawer renders with no height.
- The user turns it on from the About tab of the header drawer. It is kept per plug-in in `sessionStorage` (`connect:fake:<name>`, and the last story under `:story`), lasts across reloads and updates, and ends when Connect closes. The header turns amber; tapping it opens the stories, stacked: tap a row to go in, swipe right or Back to go out, Open plays that story in the app, Run check and Check all play them headless.
- Give every story an `about`: one sentence on what it shows, read in that drawer.
- `src/fake.ts` must import nothing Node-only. Keep the server's logic (`server/<feature>/`) apart from what spawns or reads disk (`server/services/<name>/real/`), and have `fake.ts` import only the first, with the fake beside the real one.
- Sample media imported into the UI are data URLs; turn them into Blob URLs (`URL.createObjectURL`) so iOS plays them.
- Stories are checked in the browser too, where sync is slower than in Node. Play them with a 5 s timeout, and never send a step that needs an answer from the fake in the same story as the Control that gives it: end that story on an `expect` that waits for the answer, and send the step from the next one.
- It adds about 430 KB to `ui.mjs`.

## Design

- Design mobile first with Web Platform components and Connect’s PageShell. Make gestures natural and give every gesture a visible or keyboard alternative. Use swipeable tabs for peers (Up next | Vault, as in Library), never a sidebar or a stack page for one; PageStack for drill-down, and swipe back to restore position.
- Anything that must sit over the app's stacked pages, such as a player or a full-screen layer, goes in `PageStack`'s `over`. Drawn beside `PageStack`, it ends up under every page opened since.
- A video watched with more about it, such as a lesson or a saved video, opens in the kit's `Watch`, YouTube's way: the video pinned at the top, its details scrolling under it, immersive while full; a swipe down makes it a mini player above the tab bar that keeps playing while you browse, a tap opens it again. Keep `minimized` in the Actor's model, give it a new `key` per video, and hide the video's own controls while minimized. Short vertical videos to swipe through are an `Immersive` pager instead.
- While the mini player shows, `--watch-room` is the room it takes. `PageShell` already clears it; anything else fixed to the foot of a page, such as the round +, adds `var(--watch-room,0px)` to its offset. Provide swipe to delete with Undo or confirmation where deletion belongs.
- Put Settings in the top right. Follow Library’s floating round + at bottom right for creation. Give it a descriptive accessible name, a 56px target, safe-area offsets and space below the last row.
- Use `Dialog phone="top"` for forms, with visible Close or Cancel. Use drawers for choices. Keep targets at least 44px. Show progress, empty, offline, failure and recovery states.

## Motion and swipes

Every screen that slides in goes back with a swipe right, from anywhere on it, and with a Back chevron at the top left that does the same. Never ship one that only closes from a button.

- Build every swipe on `@kestack/use-gesture`, and only on it: `useBackSwipe` for a screen or a whole-screen overlay, `useSwipe` for paging. Put each in a `GestureZone`. Never touch or pointer listeners of your own, and never a library's drag: two systems fight over one finger, and one that misses a lift stays stuck.
- A `GestureZone` inside a web-platform Dialog or Drawer needs `data-zone-gesture="auto"`: the Dialog marks its content `disabled`, and the nearest marker wins, so without it no swipe there ever starts.
- A whole-screen view, such as a player, slides in from the right on a spring and leaves the same way, so it goes back where it came from. Draw it in `<Immersive shown={!leaving}>` from `@kestack/connect-plugin/ui`; a whole page goes immersive with `PageShell`'s `immersive`. Connect slides its tab bar away and back over the App, whose frame never changes size, and what is inside keeps to the screen's own edges.
- A pager moves one item per flick. Follow the finger 1:1 with `useSwipe`, and commit on a short distance (about 16% of the screen) or a flick (about 300 px/s), then settle with a spring seeded with the release's velocity. Never scroll with `scrollIntoView({ behavior: 'smooth' })` while the user scrolls: the two fight and the page crawls.

Timings are the table in the web-platform-guidelines skill, "How it moves". The ones a plugin meets most:

| What                                        | How                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Press, hover                                | 150ms ease-out; a pressed button scales to 0.97                                                       |
| A finger moving something                   | 1:1, no easing                                                                                        |
| Let go: leaving, springing back             | `SPRING` from `@kestack/web-platform/ui/foundations` (0.2, no bounce), seeded with the finger's speed |
| Paging a whole screen after a flick         | spring 0.25, no bounce, seeded with the finger's speed                                                |
| A whole screen coming in from a tap         | spring 0.22–0.3, no bounce                                                                            |
| Drawers and dialogs                         | 250ms in, 200ms out                                                                                   |
| Anything from the keyboard, or done all day | no animation                                                                                          |

- An immersive view gives the screen back (`shown={false}`) the moment its close is decided, so Connect's tab bar slides back while the view leaves. Never call `useImmersive` for a view you draw: `Immersive` also keeps it to the screen's edges.
- Send the close Message once the view looks gone (98% of the way), never in the spring's `onComplete`, which comes about twice its `visualDuration` late.

Only `translate`, `scale` and `opacity` move. Under reduced motion nothing travels.

## Verify

Run package lint, tests and `ke-connect check`. Exercise stories and mounted UI, delayed and rejected writes, restart during work, offline use, reconnect, small screens, keyboard and both themes. State what remains unverified.
