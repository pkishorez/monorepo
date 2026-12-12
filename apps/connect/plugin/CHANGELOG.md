# @kestack/connect-plugin

## 0.0.7

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`efe2093`](https://github.com/pkishorez/monorepo/commit/efe209305d39924cdf7acc9e2e762b59ca007dbe) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every entry ships its types: `@kestack/connect-plugin/packages`, `@kestack/connect-plugin/page` and `@kestack/connect/upload`, so a TypeScript project that imports them builds.

- [#155](https://github.com/pkishorez/monorepo/pull/155) [`c6b681c`](https://github.com/pkishorez/monorepo/commit/c6b681cb3a42c21e4065932385fc494496a7eb45) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `@kestack/connect-plugin` is new. It defines what a Connect Plugin is and gives you the kit to build one. Every Plugin builds on it, and the CLI and Cloud import its contracts.

  **Breaking**

  - Pass `Plugin.table` a made StdTable, following std-toolkit's ADR 0009. Define the table, define its entities, then call `StdTable.make(table, { … })`.
  - Call a table's entities through the made table, for example `notesTable.notes.insert(…)`.
  - The host binds the table: `SQLite.bind` under the CLI, `IDB.bind` in a tab.
  - Rename `PluginHost` to `ConnectServerHost` and `PluginHostService` to `ConnectServerHostService` for a Plugin Server's host (ADR 0035).
  - Rename `Host` to `ConnectUiHost` and `HostService` to `ConnectUiHostService` for a Plugin UI's host.
  - `ConnectUiHost` now holds what a page took from `PluginLinks`, for this Plugin only: `computers`, `link(computer)` and `showStatus(computer)`.
  - A Plugin UI runs on its own origin, `<plugin>-plugin.<zone>`, booted by `bootPage` from the new `./page-runtime`. There is no Sandbox and no component mode: `./sandbox`, `./sandbox/react`, `./sandbox-api`, `HostProvider`, `PluginLinks` and `AccountHost` are gone.
  - `connect-plugin build` no longer writes `ui.html`, and `UI_HTML_FILE` is gone. `ui.mjs` and `ui.css` are the page.
  - `ConnectUiHost` no longer has `state`: a page owns its URL and reads the theme from the shared theme cookie.
  - `PluginUi.tree` takes no `Nested` view: a page has no panel beside it.
  - `PluginUi.tree` and `mount` no longer take `replicas`. The page's root Provides its Replicas as Capabilities.
  - Move a Plugin's Contract from `src/plugin.ts` to `src/contract/index.ts`. Its `./api` door and the two monoverse exceptions point at it.
  - A Plugin runs at most once on a Computer, so nothing names an Instance any more. In `./ui`, `PluginUi.instances` and `readInstances` are `PluginUi.computers` and `readComputers`, over `PluginComputers`, whose `UiComputer` carries the Plugin's Status there; `rpc(contract).at(computer)`, `need(computer)` and `status(contract, computer)` take a Computer's id. `PluginUi.api`, `InstanceApi`, `instanceApi`, `UiInstance`, `FlatInstance`, `flatOf`, `keyOf` and `atOf` are gone. `PluginUnreachable` names its `computer`.
  - `pluginPath(plugin, hash)` is `/plugins/<plugin>/<sha256>/…` and `assetsPath(computer, plugin)` is `/plugin-assets/<computer id>/<plugin>/`. `DirectoryInstance` is `DirectoryPlugin`, `InstanceStatuses` is `Statuses`, one Status per Plugin, and `InstanceName` is gone. `Reached` is v2, with `ReachedPlugin`; `computerTag` is gone. A Plugin UI of the User's own is at `<plugin>--<owner tag>-plugin.<zone>`: `PageAt` has `owner`, `pageOrigin` takes it, and `ownerTag(userId)` gives the tag, the first 10 hex digits of the sha256 of the User's id.
  - `./release-log` is `./version-log`: `VersionLog`, `VersionLogJson`, `LoggedVersion`, `SemVer`, `latestOf`, `minCliFor` and `belowMinimum`, read from `versions.json`. `versionLogFromReleaseLog` reads an old `releases.json`, every hash kept.
  - `plugin.json`'s `minConnect` is `minCli`. `connect-plugin build` takes `--min-cli`, and `./build` exports `VERSIONS_FILE` and `ANY_CLI`.

  **Minor**

  - The Plugin Contract is `Plugin.define`, with the Plugin's name, title, about, API and MCP tools.
  - The Contract also has `Plugin.server`, `Plugin.table`, `Plugin.status`, `Plugin.directory`, `Plugin.assets`, `Plugin.cannotRun` and `Plugin.answer`.
  - `Plugin.server` takes every Std Table its Plugin Server opens as `{ tables }`. `Plugin.table` refuses a table not declared, `--describe` prints their std-toolkit snapshots, and `connect-plugin build` writes them to `tables.json` (`TABLES_FILE`), listed in `plugin.json` and hashed like every other file.
  - `./page` has `pluginId`, `pageId`, `ofPluginId` and `isPluginId`: a Plugin's id on a Computer is its name, or `<name>--<owner tag>` for one of the User's own. A Plugin UI of the User's own reaches its Plugin by that id.
  - The package defines a Plugin's names and Status, and Asset Refs.
  - It defines a Version: `PluginPackage`, the Schema of `plugin.json`, `packageHash`, and the file names a Version may ship.
  - `SHARED_MODULES` lists the modules Cloud lends a Plugin UI, `@kestack/use-gesture` and web-platform's `header`, `page`, `sidebar` and `tab-bar` blocks among them, so a page's drawer and swipes share the host's gestures.
  - `Plugin.status(text, kind)` sets the Status's line at any time. The kind is success, warning or danger.
  - While the Plugin Server starts, the line shows beside Starting. Once it listens, its kind colours the dot green, amber or red.
  - `statusTone` and `statusLine` say how a Status is drawn and in what words, so every screen agrees.
  - `Plugin.answer` maps an RPC or MCP tool onto one Operation of the server's Kabuki tree in one line, for example `Add: (todo) => Plugin.answer(todos.add(todo))`.
  - `Plugin.answer` works for an Effect or a Stream. It keeps the Contract's own errors, and turns the tree's `Stopped`, which no Contract names, into a defect.
  - `./host` is the Host API, with the five variables a Plugin Server is given.
  - `./link` has the paths and Key rules on a Computer's Tunnel.
  - `./version-log` has the `VersionLog` Schema.
  - `./packages` has the paths Cloud serves each Version's files at, `/registry/packages/<hash>/<file>`, and `loadPackage`, `verify` and `fetchBytes`, which read a Version and check every file by its sha256.
  - `./node` serves a Plugin Server under the CLI.
  - `./tab` runs a Plugin Server in a browser tab for fake mode.
  - `./testing` mounts a Plugin's Kabuki page under its own router for a test, over a fake `ConnectUiHost`. Its `host` option can replace any of the fake's fields.
  - `./testing/node` stands in for the CLI in a server's tests.
  - `serving` runs the server on a free port against a Host API that records each Status.
  - `clientAt` and `mcpAt` call the server with `TOKEN`.
  - `./ui` makes a page. `PluginUi.define` is for `src/ui/page.tsx`, and `PluginUi.tree` is the page's Kabuki tree.
  - `./ui` also has `PluginUi.computers`, `readComputers`, `rpc`, `gate`, `route` and `status`.
  - `./ui` has `PageShell`, the layout every Plugin's page shares: the top spacing under the status bar, a header with a large 28px title or a trigger, a subtitle and actions, the content's 16px gutter (32px on a wide page) and a dock at the foot. The header shows a hairline only once the content scrolls under it, and the dock only while content runs on under it. The content fills the height left, so an empty state can sit in its middle. `connect-plugin build` and `connect-plugin dev` add its styles to the page's own.
  - `PageShell` pads with the `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` variables, falling back to the screen's safe areas. Inside Connect they are 0, since Connect keeps clear of the screen's edges, and its `dock` is drawn by the shell on the same terms.
  - A page's Actors reach their host through `ConnectUiHost`: `toast`, `confirm`, `copy` and `open`.
  - `ConnectUiHost` also gives the Computers that run this Plugin: `computers`, a `link` to one, and `showStatus`.
  - A page cannot reach any other Plugin.
  - The root page Provides its own Replicas, on a `Store` in the page's own IndexedDB.
  - `./page-runtime` runs a Plugin UI: `bootPage` asks the Cloud API, with the sign-in cookie, for every Computer that runs the Plugin and a plugin key for each, then loads `ui.mjs` and `ui.css` by sha256 and links their shared modules.
  - It links to the Plugin on each Computer over its Tunnel with the plugin key, and asks Reach again every 10 seconds, and at once when a link closes with 4401, 4409 or 1006, so a new key, a moved tunnel or a new Version heals itself. A new Version reloads the page.
  - `connect` is not a Plugin name a page can have: it is Connect's own caller name, so no page is served at `connect-plugin.<zone>` and no plugin key named `connect` is accepted.
  - Its last answer and code are kept on the page's origin, so the page opens offline with what its Plugin keeps in the browser.
  - The host draws its own screens for each phase: opening, signed out, no Computer runs the Plugin, its Computers cannot be reached, failed and ready.
  - The page is drawn inside a `GestureProvider`, so `SwipeRow` and the other gesture parts work in it.
  - `connect-plugin dev` opens a Plugin's page in fake mode with `devPage`: its real Plugin Server runs in the tab on three fake Computers, one of them away.
  - `Plugin.server` may return `http` routes, served under `/http` behind the same token as `/rpc`. `Plugin.caller` reads the `ke-connect-caller` header.
  - The `connect-plugin build` bin, and `./build`, build one Plugin's folder into a Version in `dist/package/`.
  - A Version has `server.mjs`. A Plugin with a page also gets `ui.mjs` and `ui.css`, which import the shared modules as `connect-shared:` for the page's host to lend.
  - `plugin.json` carries the Plugin's title and names each file by its sha256.
  - `Plugin.define` takes `uses`, the other Plugins its page may reach, `[]` unless given. `connect-plugin build` writes it into `plugin.json`.
  - `plugin.json` may say which other Plugins its page `uses`, or `'*'` for all. `PluginUses` and `PackageFiles` are its Schemas.
  - `icon.svg` is copied from the Plugin's folder.
  - The Plugin Server's entry is `src/server/index.ts`.

- Updated dependencies [[`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9), [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
  - @kestack/kabuki@0.0.6
  - @kestack/rpc-toolkit@0.0.7
  - @kestack/std-toolkit@0.0.7
  - @kestack/use-gesture@0.0.3
