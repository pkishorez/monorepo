# @kestack/devtools

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - DevTools is now one Kabuki app made of three Tools: Lotel, Monoverse and Kabuki. An AI agent now reaches it through MCP tools at `/mcp` instead of Client Commands. Monoverse shows a Project as its folder tree, checked by `@kestack/monoverse`. Kabuki shows the Inspector for any connected app.

  **Breaking**

  - Read traces, logs and Kabuki Sessions through the MCP tools at `/mcp`. The `devtools` command now only serves.
  - Stop using the `list-traces`, `get-trace`, `kabuki` and `skills` commands, the `--url` option and `DEVTOOLS_URL`. They are gone, as is the shipped `devtools` skill.
  - Call each Tool's RPC at its own path: `/rpc/lotel` and `/rpc/monoverse`. `/rpc` and `/story-evidence` no longer answer.
  - Set source roots with `sourceRoots` in a Package's `monoverse.json`. `laymos.config.json` is no longer read.
  - Monoverse no longer opens Packages in Laymos and shows no Stories.
  - Pick the branch in the Monoverse view. Projects no longer have labels or a Worktree choice when picked.
  - Save your Lotel filters again. They are kept under new keys, so filters saved before are lost once.
  - Stop relying on `?trace=` to open a Trace. It no longer does.

  **Minor**

  - Lotel, Monoverse and Kabuki are each one Kabuki Actor that starts from its Input, shown under one header.
  - Preferences belong to the app and are shared by every Tool.
  - MCP at `/mcp`, on the server's own port. Add it with `claude mcp add --transport http devtools http://127.0.0.1:14400/mcp`.
  - `lotel_traces`, `lotel_trace` and `lotel_logs` read Lotel.
  - `kabuki_sessions`, `kabuki_look`, `kabuki_timeline`, `kabuki_step`, `kabuki_send`, `kabuki_travel`, `kabuki_fork`, `kabuki_fakes`, `kabuki_control`, `kabuki_stories` and `kabuki_play` read and drive connected Kabuki apps.
  - The Kabuki Tool reads a Kabuki Session through its ten calls and shows the Inspector from `@kestack/devtools-kabuki`.
  - The Inspector is one Board of the app's Instances over its Timeline. It has each card's Actions, Fork, a preview of a past Step in the app, World for the app's Fakes, and the app's Stories, each played with one click.
  - Monoverse shows the repository's folder tree, with each Package as one node. Going into a Package shows its own tree.
  - Selecting something draws arcs to what it uses and what uses it, and dims the rest.
  - Monoverse's Project picker walks folders from the home folder down. It names each Project by its `package.json` name.
  - Branch reads any local branch, from its worktree or straight from git.
  - Compare to picks another branch, or Uncommitted to show only work not committed yet.
  - Changes marks added, modified and deleted files, and the folders holding them.
  - The current place, branch included, is kept in the URL.
  - View changes and Browse files open a folder as a tree of its files beside one file's diff, filling the window.
  - That view has a resizable divider. Arrow keys and swipes move between files.
  - A Package with a `monoverse.json` is checked on the server by `@kestack/monoverse`, the same engine as `monoverse lint`. It runs on any branch, in a worker thread.
  - Each Violation carries the CLI's message, line and column. Counts show on every file, folder and Package.
  - An import that a door or an exception lets through is shown as an Exception.
  - The view settings choose which Connections are drawn: Violations, Exceptions and Allowed.
  - The tree marks leaves: folders that import nothing outside themselves, with a leaf score.
  - The tree marks doors and how many folders use each.
  - The tree shows how many outside folders a folder reaches.
  - Double-clicking a folder, or Show alone, shows it alone with a trail back up. The outside folders it connects to are dimmed, or hidden by a setting.
  - From 1200px wide, two side panels hold the project, selection, Packages, Branch, Compare to, Changes and the view settings.
  - Reset to default view puts the tree back as it first opened.
  - A reload button reads the open project again and keeps what is open and selected.

  **Patch**

  - The tree and the folder view draw only the rows on screen. A Package with hundreds of files opens and selects quickly, on a phone too.
  - Monoverse loads showing the outline of a folder tree and the name of what it is opening.
  - A connection's colour shows its direction: what the selection uses, and what uses it.
  - `@kestack/monoverse` is a dependency, installed with its native `oxc-parser` and `oxc-resolver`.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/monoverse@0.0.1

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
