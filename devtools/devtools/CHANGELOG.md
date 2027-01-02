# @kestack/devtools

## 0.0.20

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** DevTools needs Node 24 or later.
  - **Breaking:** Fake Apps, their builds and their pictures are gone, with `/fake-apps`, `/fakes/<id>/` and `/tabs/<name>`, which is now `/kabuki-apps/<name>`. Describe your apps in a `workbench.ts` instead, with `@kestack/workbench`.
  - **Breaking:** the `devtools kabuki` command is gone. `devtools` starts the server, and `devtools scenarios` plays Scenarios.
  - **Breaking:** the MCP tools `kabuki_start_fake_app`, `kabuki_stop_fake_app`, `kabuki_get_fake_apps`, `kabuki_get_fake_app_stories` and `kabuki_take_shots` are gone, and so are `kabuki_stories`, `kabuki_play` and `kabuki_render`: use `flows_list`, `flows_test` and `flows_build`.
  - **Breaking:** only pages on this computer may connect. Allow others with `--origin`, or with a `--token` they dial with. An app must use the `@kestack/devtools-kabuki` of the same release.

  **Minor**

  - The Workbench runs a project's real apps: add a project by its folder, then start and stop one app, a group or a whole worktree, and see why one failed and what it printed. An app is built only when its code changed. Agents do the same over MCP, with the `workbench_*` tools, and never see a secret.
  - A running web app has browsers: DevTools opens as many as asked, Chrome of a computer or Safari of an iPhone, without a window, each with its own sign-in, and shows the page live to click and type in, in a window or an iPhone, or full screen. Agents use them over MCP. On a Mac only, for now.
  - Scenarios are walkthroughs of the real apps, played from DevTools, from a terminal with `devtools scenarios`, or over MCP, with a picture after each step, in the window or the iPhone it was taken in. What they start stops as soon as none needs it, and goes with its data; **Play and keep open** leaves it. What you start is never stopped, and what a Scenario uses can't be stopped until it ends: DevTools says so at once. Each app and browser says whether you or a test started it. The Tests page tells them as a story, in parts, each with what it proves and how long it took.
  - Scenarios play several at a time. They share one Chrome and what they do first, and apps build at the same time, each only when its code changed.
  - The Tests page of the Workbench leads to each app open on its fakes, to play its Flows at once, or at the speed you pick.
  - The Sidebar lists every Kabuki app that is connected, web pages and programs alike, each with a dot for Connected or Reconnecting. Its page has the app's Flows, and waits for an app that is gone. Its Actors, Fakes and History are for agents, with the `kabuki_*` tools.
  - DevTools can be reached from your own production pages: `--token` guards every dial, `--host` names a tunnel it is reached at, and `--no-evaluate` refuses to run code in a page.
  - `flows_build` shows you the Flows a change touched: an agent flags them, DevTools builds the app on its fakes and answers a link for this Mac and one for a phone on the same Wi-Fi, over https. It keeps serving each build until its worktree is deleted. `flows_list` lists an app's Flows, and `flows_test` plays them on a phone and a desktop, with nothing running.
  - The `flows_*` tools list, test, flag and build component states with the Flows.
  - `flows_record` makes videos of Flows: what a person does in the app, with a cursor and nothing else of DevTools, for a phone or a desktop, with sounds when asked. It begins once the app is ready. It needs `ffmpeg`.
  - `devtools_tunnel` puts all of DevTools behind one public link with a key, only when asked, and closes it two hours after a page was last opened through it. MCP is never reached through it. It needs `cloudflared`.
  - The MCP tools gain `js_eval` and `kabuki_instance`.

## 0.0.19

No changes in this release.

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - DevTools is rebuilt from scratch: a server, its MCP, a browser app that runs any app in fake mode, and the `devtools` command. Lotel, the Monoverse page and the Kabuki screen are gone.

  **Breaking**

  - The `devtools` command serves, and takes pictures of Stories. `list-traces`, `get-trace`, `skills` and the old `kabuki` commands are gone, with `--url` and `DEVTOOLS_URL`.
  - Lotel is gone: the server takes no traces or logs at `/v1/traces` and `/v1/logs`, and `/rpc/lotel` no longer answers. `@kestack/effect-tracer` is no longer released.
  - The Monoverse page is gone, with `/rpc/monoverse`. `monoverse lint` still checks a repository.
  - The Kabuki page is gone, with `/kabuki`. Running Kabuki apps still connect, and an agent reads and drives them through the `kabuki_*` MCP tools.
  - `--db` and `DEVTOOLS_DB` are gone: DevTools keeps no database.
  - All RPC is at `/rpc`: shots are asked for there, not at `/rpc/kabuki/shots`.

  **Minor**

  - Fake Apps runs any app that has a `build:fake` script: give its folder, and DevTools builds it and serves it at `/fakes/<id>/` until you stop it. Its page shows the tabs it is open in and a picture of every Story, folded by how the app opens and taken again all at once, a fold at a time or alone, and rebuilds it in place. Those that ran before are kept under Recent.
  - Open tabs lists every Kabuki app open in a browser, on any device that reaches DevTools. Open one to see its Actors, do what they can do, and change its fake world from here.
  - Add the MCP server with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`. Its `kabuki_*` tools read and drive a running app, and five more start and stop a Fake App, list its Stories and take a picture of each.
  - `devtools kabuki <url> --shots` saves a picture of every Story of an app, on a phone and a desktop.
  - Running `devtools` again while it runs, or on a port something else uses, says so and stops.

  **Patch**

  - `--shots` takes every picture about twice as fast, and faster still while its tabs are open from the last run.

## 0.0.17

### Patch Changes

- [#111](https://github.com/pkishorez/monorepo/pull/111) [`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Definitions build their own Actor, Children are a plain object, and Queries are typed. **Breaking.**

  **Breaking**

  - `Actor.build(Auth, { … })` → `Auth.build({ … })`, and `Page.build(…)` → `Items.build({ pages })`. `Actor` is now just `define` and `child`.
  - `children` is a plain object of `Actor.child(…)` slots, each typed by the level it sits in:
    `children: { rows: Actor.child(RowLive, { each, input, props, emits }) }`.
    A hand-written `{ actor }` slot no longer compiles.
  - A Query is declared in `define` and answered in `build`; args and answer are checked against their Schemas:
    `queries: { peers: { args: { room: Schema.String }, result: Schema.Array(Schema.String) } }` in `define`,
    `queries: { peers: (self, { room }) => … }` in `build`.
  - `send` returns what happened to the Message, `'handled' | 'ignored' | 'queued' | 'refused'`, instead of `true` / `false`.
  - `running.query(id, name, args)` is removed: use `instance.queries`.
  - Types in `core/actor`: `ChildOf` → `MakeChild`, `Query` → `Answer`; `Declared` and `DeclaredQueries` are new; `Stopped.query` is optional.

  **New**

  - `instance.until(test)` waits until the Instance's data passes `test`, narrowed to match, and fails with `Stopped` if it stops first.
  - devtools: the Blueprint shows each Query's args and answer.

## 0.0.16

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`609ac1f`](https://github.com/pkishorez/monorepo/commit/609ac1f51a43f7890ba749fba58d4cc84b9048d5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - DevTools lists Kabuki Sessions by app, then Environment (from `connect({ environment })`, else the page's host). `devtools kabuki sessions` prints the same tree and takes `--app` and `--env`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`dd00cf6`](https://github.com/pkishorez/monorepo/commit/dd00cf6204350a87bc938df525784ba47723f233) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A tab keeps the Kabuki Session name it asked for, so a reload no longer drifts to `-2`, `-3`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`0730b39`](https://github.com/pkishorez/monorepo/commit/0730b39b7e2a384505b1e35213e7222ec979597d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - DevTools has a Kabuki page at `/kabuki`: live Kabuki Sessions on the left, and the Inspector on the one picked. `?session=<name>` opens one directly.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`0730b39`](https://github.com/pkishorez/monorepo/commit/0730b39b7e2a384505b1e35213e7222ec979597d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - DevTools keeps every Kabuki app that connects as a Kabuki Session. `devtools kabuki sessions`, `history`, `changes` and `snapshot` read them. `@kestack/devtools-kabuki/server` holds the routes.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`d536eba`](https://github.com/pkishorez/monorepo/commit/d536eba2f204ac16b3a0cd867a4c6f852c6e8dfe) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Kabuki in DevTools is steadier: the `/kabuki` list survives a server restart, follows each app's page, and waits for a Session's first answer. DevTools works at `localhost` as well as `127.0.0.1`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`c012561`](https://github.com/pkishorez/monorepo/commit/c012561d0faa31aa672ae341876db80bd0471deb) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Kabuki apps connect to DevTools as Kabuki Sessions, read through the Kabuki Session Api, with an in-page Inspector too.

- [#101](https://github.com/pkishorez/monorepo/pull/101) [`ef13d1f`](https://github.com/pkishorez/monorepo/commit/ef13d1f2295a29b051b99e5be3a2338ef9cf3b85) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `devtools` installs as one minified file. Its only dependencies are `oxc-parser`, `oxc-resolver` and `tsx`, which can't be bundled. The npm package is only the CLI and its UI: the `./lotel` exports are left out.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`609ac1f`](https://github.com/pkishorez/monorepo/commit/609ac1f51a43f7890ba749fba58d4cc84b9048d5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Under `vite dev`, `app()` forwards Kabuki Sessions at `/__devtools/kabuki/connect` on the site's own origin to DevTools, and nothing else of DevTools. `app({ devtools })` sets the server, or `false` for none.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`c012561`](https://github.com/pkishorez/monorepo/commit/c012561d0faa31aa672ae341876db80bd0471deb) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The Kabuki Inspector moved into DevTools, rebuilt on a canvas over a Timeline, with Time Travel and Fork.

  Breaking: `KabukiDevtools` and `Inspector` are gone from web-platform, and `story` is no longer played. `recipes/devtools` keeps `DevtoolsDock`.

- [#101](https://github.com/pkishorez/monorepo/pull/101) [`cacaf15`](https://github.com/pkishorez/monorepo/commit/cacaf15813485ad3ba06e7c656525c63ac4972ba) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Browser stories load `playwright-core` from the project first, as they do Vite, so they run from DevTools' bundle too.

## 0.0.15

### Patch Changes

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.4
  - laymos@0.0.15

## 0.0.14

### Patch Changes

- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - laymos@0.0.14
  - @kestack/std-toolkit@0.0.3

## 0.0.13

### Patch Changes

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.2
  - laymos@0.0.13

## 0.0.12

### Patch Changes

- [`83f6125`](https://github.com/pkishorez/monorepo/commit/83f6125efe19c5d990bf115b560c79bc5300abe6) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: `@kestack/lotel` is now part of `@kestack/devtools`, and so are the DevTools views that lived in the private `@devtools/ui`. Import Lotel from `@kestack/devtools/lotel`, `@kestack/devtools/lotel/rpc` and `@kestack/devtools/lotel/telemetry` instead of `@kestack/lotel`, `@kestack/lotel/rpc` and `@kestack/lotel/telemetry`. `@kestack/lotel/sqlite` is gone: `sqliteTelemetryStoreLayer` comes from `@kestack/devtools/lotel`. The Lotel subpaths ship built JavaScript with types.

  `@kestack/devtools/rpc` is no longer exported: only DevTools' own server, browser UI and Client Commands use it.

  Lotel's Span and Log Records drop `flowId` and `participantName`; records stored with them still read.

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: DevTools now hosts two Tools, Lotel and Monoverse, with Laymos opened inside Monoverse. The Flow Tool, its `/flow` route, `list-flows`, `get-flow` and `devtools snapshot` are removed, and so is the `/laymos` route. In `@kestack/devtools/rpc`, `NotPnpmWorkspaceError` is now `NoPackageJsonError`, and `FlowEntryEntitySchema`, `RegistryToolSchema` and `ProjectEntryEntitySchema` are gone.

  Monoverse reads npm, yarn, bun and pnpm monorepos, and a single package too (including a pnpm one whose `pnpm-workspace.yaml` lists no `packages`), and draws Packages the way Laymos draws a Project, with changed, added and deleted ones marked. The Stories tab shows the new Laymos Stories, with recordings for browser Proofs, and only reloads the Proof files that changed.

- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - laymos@0.0.12
  - @kestack/std-toolkit@0.0.1
