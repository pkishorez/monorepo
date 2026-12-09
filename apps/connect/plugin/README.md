# @kestack/connect-plugin

What a Connect Plugin is and the kit to build one: its Contract, the Host API and Tunnel paths it meets, and the helpers that serve it, draw its screens, test it and build it into a Version

## Big picture

Every Plugin, in `apps/connect/plugins/`, is built on this package and on
nothing of the CLI. It holds three things.
`src/contract` says what a Plugin is, running nothing: the Plugin Contract,
its names and Status, the `plugin.json` a Version ships with, the Version
Log, the Host API and the five variables between the CLI and a Plugin
Server, the paths on a Computer's Tunnel, and a Plugin UI's address and the
call it makes to the Cloud API, with the exact list of shared modules Cloud
lends it. `src/kit` builds on it: `serve` runs a Plugin Server under the
CLI, `inTab` runs it in a tab for fake mode, `PluginUi` makes its Plugin UI,
`bootPage` runs that Plugin UI on its own origin, `mount` tests a Plugin UI
as its page mounts it, and `serving` plays the CLI for a Plugin Server's
tests. `src/build` is the `connect-plugin` bin: it builds one Plugin's
folder into a Version.

[`@kestack/connect`](../cli/README.md) (the CLI) and
[`@kestack/connect-cloud`](../cloud/README.md) import the same contracts
from here, so a Plugin and the programs that run it agree on one copy.
Dependencies only point down: nothing here imports the CLI. The words
are in [../CONTEXT.md](../CONTEXT.md); why a Plugin is shaped this way is in
[../docs/adr/](../docs/adr/), above all 0020 (a server on the address it is
given), 0024 (the Version Log, then called the Release Log), 0033 (a Plugin ships as one build), 0037 (a Plugin runs once on a Computer) and
0035 (its two hosts, `ConnectServerHost` and `ConnectUiHost`). What a page
that is a Kabuki tree gets from its host, and what it does not, is in
[docs/a-kabuki-page.md](docs/a-kabuki-page.md).

## Install

```sh
pnpm add -D @kestack/connect-plugin effect react
```

- `effect`: every contract is an Effect Schema or RpcGroup, and the kit runs on Effect.
- `react`: a page is a Kabuki tree drawn with React, and the page runtime is React.
- `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`: `connect-plugin build` bundles the Plugin Server and builds the page with them.
- `tsx`: inside this monorepo the `connect-plugin` bin runs `src/build` from source; installed from npm it runs the built `dist/`.

## Exports

### `@kestack/connect-plugin`

| Export              | What it does                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Plugin.define`     | Makes a Plugin Contract from its name, title, what it is about, its API, its MCP tools and the Plugins it uses. |
| `Plugin.server`     | Pairs a Contract with the Effect that builds its handlers, and the Std Tables it opens: the Plugin Server.      |
| `Plugin.table`      | Opens one of the Plugin's Std Tables from its host; one `Plugin.server` does not declare fails.                 |
| `Plugin.status`     | Sets the Status's line, any text with a kind (success, warning or danger), at any time.                         |
| `Plugin.directory`  | Streams the Directory: every Computer of the User and its Plugins.                                              |
| `Plugin.assets`     | Gives the Asset Ref of a file in the Plugin's assets folder, and lists them all.                                |
| `Plugin.cannotRun`  | Fails the Plugin Server with the reason its Status shows.                                                       |
| `Plugin.answer`     | Hands a root Operation's answer or stream to an RPC or tool, a stopped Kabuki tree becoming a defect.           |
| `Plugin.caller`     | Reads which Plugin's page calls an `http` route, from the `ke-connect-caller` header.                           |
| `PluginCannotRun`   | The error a Plugin Server fails with when it cannot run.                                                        |
| `ConnectServerHost` | The Service a host gives a Plugin Server: its tables, Status, Directory and assets.                             |
| `Directory`         | The Schema of the Directory.                                                                                    |
| `DirectoryComputer` | The Schema of one Computer in the Directory.                                                                    |
| `DirectoryPlugin`   | The Schema of one Plugin in the Directory, with the URLs of its API and MCP.                                    |
| `PluginName`        | A Plugin's name, a lowercase folder name of up to 63 characters.                                                |
| `PluginHash`        | A sha256 in hex, naming a Version.                                                                              |
| `PluginStatus`      | Where one Plugin is: Preparing, Starting, Ready, Failed or Stopped, with its line.                              |
| `StatusKind`        | The kind of a Status's line: success, warning or danger.                                                        |
| `statusTone`        | The dot one Status is drawn with: ready, busy, failed or idle.                                                  |
| `statusLine`        | The words one Status is said in: its line, else where it is.                                                    |
| `Statuses`          | Every Plugin's Status, by Plugin.                                                                               |
| `statusOf`          | Reads one Plugin's Status from `Statuses`, or `null`.                                                           |
| `assetsPath`        | The Asset Ref prefix of one Plugin's assets folder.                                                             |
| `resolveAsset`      | Turns an Asset Ref into a URL on its Computer's tunnel, or `null` while it cannot be reached.                   |
| `resolveAssets`     | Resolves every Asset Ref in a text.                                                                             |
| `PluginPackage`     | The Schema of `plugin.json`: name, title, about, MCP, `minCli`, each file's sha256 and its shared modules.      |
| `PluginPackageJson` | `PluginPackage` read from and written to JSON text.                                                             |
| `packageHash`       | The sha256 in hex of a `plugin.json`'s bytes, which names the Version.                                          |
| `PackageFile`       | The Schema of the file names a Version may ship.                                                                |
| `PACKAGE_FILE`      | `plugin.json`.                                                                                                  |
| `SERVER_FILE`       | `server.mjs`, the Plugin Server.                                                                                |
| `UI_FILE`           | `ui.mjs`, the Plugin UI.                                                                                        |
| `UI_CSS_FILE`       | `ui.css`, the Plugin UI's styles.                                                                               |
| `PackageFiles`      | The Schema of `plugin.json`'s `files`: each file's sha256.                                                      |
| `PluginUses`        | The Schema of the Plugins a page may reach: a list of names, or `*`.                                            |
| `ICON_FILE`         | `icon.svg`, the Plugin's icon, copied from the Plugin's folder.                                                 |
| `TABLES_FILE`       | `tables.json`, the std-toolkit snapshot of every table the Plugin Server declares.                              |
| `SHARED_MODULES`    | The exact modules Cloud lends a Plugin UI; `ui.mjs` leaves them out and imports them as `connect-shared:`.      |
| `SharedModule`      | The Schema of one of them, as `plugin.json`'s `shared` lists them.                                              |
| `SHARED_SCHEME`     | `connect-shared:`, what `ui.mjs` writes before each shared module it imports.                                   |
| `sharedSpecifier`   | The specifier `ui.mjs` imports one shared module by.                                                            |
| `sharedIn`          | Every shared module a `ui.mjs` imports.                                                                         |
| `linkShared`        | Points each shared import of a `ui.mjs` at the module Cloud gives for it.                                       |

### `@kestack/connect-plugin/host`

| Export              | What it does                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `HostApi`           | The Host API the CLI serves every Plugin Server: `SetStatus` and the `Directory` stream.         |
| `HostStatus`        | What a Plugin Server tells: a Line with its kind, Ready, or Failed with why.                     |
| `UnknownToken`      | The error for a call whose token no running Plugin holds.                                        |
| `HOST_PATH`         | Where the Host API answers, `/rpc`.                                                              |
| `Directory`         | The Schema of the Directory.                                                                     |
| `DirectoryComputer` | The Schema of one Computer in the Directory.                                                     |
| `DirectoryPlugin`   | The Schema of one Plugin in the Directory.                                                       |
| `PluginEnv`         | The names of the five variables a Plugin Server is given.                                        |
| `TOKEN_HEADER`      | The header that carries `CONNECT_TOKEN`, `connect-token`.                                        |
| `sameSecret`        | Compares a given token with the one held, in constant time.                                      |
| `RPC_PATH`          | Where a Plugin Server answers its API, `/rpc`.                                                   |
| `MCP_PATH`          | Where a Plugin Server answers its MCP, `/mcp`.                                                   |
| `DESCRIBE_FLAG`     | `--describe`, which makes a Plugin Server print its Contract and its tables' snapshots and exit. |

### `@kestack/connect-plugin/link`

| Export            | What it does                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `pluginPath`      | The path of one Plugin's API or MCP on a Tunnel, `/plugins/<plugin>/<sha256>/…`. |
| `pluginOfPath`    | Reads a Plugin path back into its Plugin, sha256 and door, or `null`.            |
| `assetsPath`      | The Asset Ref prefix of one Plugin's assets folder.                              |
| `assetsOfPath`    | Reads an Asset Ref back into its Computer, Plugin and file, or `null`.           |
| `resolveAsset`    | Turns an Asset Ref into a URL on its Computer's tunnel, or `null`.               |
| `resolveAssets`   | Resolves every Asset Ref in a text.                                              |
| `ASSETS_PREFIX`   | `/plugin-assets`, where every Asset Ref starts.                                  |
| `ASSETS_DOOR`     | `/assets`, where a Plugin Server serves its assets folder.                       |
| `COMPUTER_PATH`   | `/rpc`, where the Computer API answers on a tunnel.                              |
| `HEALTH`          | `/health`, the tunnel's reachability check.                                      |
| `PROTOCOL`        | `ke-connect`, the WebSocket subprotocol every socket to a Computer offers.       |
| `KEY_PREFIX`      | `key.`, the prefix of the subprotocol that carries the Key.                      |
| `KEY_HEADER`      | `ke-connect-key`, the header that carries the Key over HTTP.                     |
| `keyProtocols`    | The subprotocols that carry a Key on a WebSocket.                                |
| `KEY_EXPIRED`     | The close code for a Key no longer held.                                         |
| `keyExpired`      | Whether a close was for an expired Key.                                          |
| `PLUGIN_MISMATCH` | The close code for a socket to a Version the Plugin does not run.                |
| `PluginMismatch`  | The Schema of that close's reason: the Version the Plugin runs.                  |
| `mismatchReason`  | Writes that close's reason.                                                      |
| `mismatchOf`      | Reads a close as a mismatch, or `null`.                                          |
| `DEFAULT_ORIGINS` | The page origins a Computer lets in unless told otherwise.                       |
| `allowsOrigin`    | Makes a check of an origin against a list of patterns.                           |

### `@kestack/connect-plugin/version-log`

| Export                     | What it does                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| `VersionLog`               | The Schema of a Plugin's `versions.json`: its name and every Version, latest last.             |
| `VersionLogJson`           | `VersionLog` read from and written to JSON text.                                               |
| `versionLogFromReleaseLog` | Reads an old `releases.json` as a `VersionLog`, its `minConnect` as `minCli`, every hash kept. |
| `LoggedVersion`            | The Schema of one Version in the log.                                                          |
| `SemVer`                   | The Schema of a version such as `0.12.0`.                                                      |
| `latestOf`                 | The latest Version of a log.                                                                   |
| `minCliFor`                | The Minimum CLI of a new Version, or why it is refused.                                        |
| `belowMinimum`             | Whether a version is older than a minimum.                                                     |

### `@kestack/connect-plugin/packages`

| Export            | What it does                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| `PACKAGES_PATH`   | `/registry/packages`, where Cloud serves each Version's files.                                   |
| `filePath`        | A Version file's path, `/registry/packages/<hash>/<file>`.                                       |
| `fileUrl`         | That path under a base URL.                                                                      |
| `fileOfPath`      | Reads a path back into its hash and file, or `null`.                                             |
| `PackageFileName` | The Schema of the files a Version may be asked for: `plugin.json` and the files it names.        |
| `contentTypeOf`   | The content type a file is served with.                                                          |
| `fileResponse`    | A file as a `Response`, cached for good, or 404.                                                 |
| `loadPackage`     | Reads a Version file by file, checking each against `plugin.json` and `plugin.json` by its hash. |
| `verify`          | Checks bytes against a sha256.                                                                   |
| `fetchBytes`      | Fetches a file, failing with `FetchFailed`.                                                      |

### `@kestack/connect-plugin/page`

| Export             | What it does                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| `pageOfHost`       | Reads a Plugin UI's host, `[<stage>-]<plugin>-plugin.<zone>`, or `null`.                          |
| `pageHost`         | Writes a page's host back.                                                                        |
| `connectHost`      | The host of the Connect a page belongs to, `[<stage>-]connect.<zone>`.                            |
| `placeOfConnect`   | Reads a Connect host into its stage and zone.                                                     |
| `pageOrigin`       | The origin of a Plugin's page, from its Connect's origin.                                         |
| `samePlace`        | Whether a page and a Connect are of the same stage and zone.                                      |
| `isPagePluginName` | Whether a name can be a page host's Plugin.                                                       |
| `pluginId`         | A Plugin's key on a Computer: its name, or `<name>--<owner tag>` for one of the User's own.       |
| `pageId`           | The Plugin id of a page read by `pageOfHost`.                                                     |
| `ofPluginId`       | Reads a Plugin id back into its name and owner tag, or `null`.                                    |
| `isPluginId`       | Whether a Plugin id is one: what a Plugin key's caller must be.                                   |
| `pluginKey`        | Signs a plugin key: which page may reach which Computer, until when.                              |
| `callerOfKey`      | The Plugin a key was signed for.                                                                  |
| `mayReach`         | Whether a caller may reach a Plugin, given what it uses.                                          |
| `ReachApi`         | The Cloud API call a Plugin UI makes, signed in: `Reach`.                                         |
| `Reached`          | Its answer: the Plugin, its title, where its code is, and each Computer with its key and Plugins. |
| `ReachedComputer`  | One Computer in that answer.                                                                      |
| `ReachedPlugin`    | One Plugin in that answer.                                                                        |
| `PageCode`         | Where a page's `ui.mjs` and `ui.css` are, and whether they need the key.                          |
| `NotAPage`         | The error for a call from no page's origin.                                                       |
| `REACH_PATH`       | `/rpc/reach`.                                                                                     |
| `PAGE_PREFIX`      | `/plugin-page`, where a page's own files are asked of its Connect.                                |
| `PAGE_HEADER`      | `ke-connect-page`, the page host those files are for.                                             |

### `@kestack/connect-plugin/node`

| Export                | What it does                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `serve`               | Runs a Plugin Server under the CLI from its five variables, and tells the Host API how it is. |
| `listen`              | Runs a Plugin Server on a given place, for a test or a host of its own.                       |
| `placeFromEnv`        | Reads the five variables into a place.                                                        |
| `NotStartedByConnect` | The error when the variables are missing.                                                     |

### `@kestack/connect-plugin/tab`

| Export  | What it does                                                                      |
| ------- | --------------------------------------------------------------------------------- |
| `inTab` | Runs a Plugin Server in the tab over IndexedDB and gives a client protocol to it. |

### `@kestack/connect-plugin/ui`

| Export                   | What it does                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PluginUi.define`        | Makes what a Plugin's `src/ui/page.tsx` exports: its Contract's name and API, and the `Page` of its tree.                                                   |
| `PluginUi.tree`          | Makes a `Page` that runs a Plugin's own Kabuki tree, its pages routed by the page's URL.                                                                    |
| `PluginUi.route`         | A Route to one of its pages.                                                                                                                                |
| `PluginUi.computers`     | Streams every Computer of the Account that runs this Plugin, with its Status.                                                                               |
| `PluginUi.readComputers` | Reads them once.                                                                                                                                            |
| `PluginUi.rpc`           | A typed client of the Plugin on one Computer, or `null` while it cannot be reached.                                                                         |
| `PluginUi.gate`          | Keeps a Replica in step with the Plugin on one Computer.                                                                                                    |
| `PluginUi.status`        | Opens the Plugin's Status on one Computer in the Hub.                                                                                                       |
| `PageShell`              | Lays out a Plugin's page as every Plugin's is: the top spacing, a header with its title, subtitle and actions, the content's gutter and a dock at the foot. |
| `PluginUnreachable`      | The error for a Computer that cannot be reached.                                                                                                            |
| `PluginComputers`        | The Schema of every Computer that runs the Plugin, with whether the list is live.                                                                           |
| `UiComputer`             | The Schema of one Computer in that list, with the Plugin's Status there.                                                                                    |
| `Origins`                | The Schema of each Computer's tunnel origin.                                                                                                                |
| `PluginStatus`           | Where the Plugin is on one Computer.                                                                                                                        |
| `StatusKind`             | The kind of a Status's line: success, warning or danger.                                                                                                    |
| `statusTone`             | The dot one Status is drawn with.                                                                                                                           |
| `statusLine`             | The words one Status is said in.                                                                                                                            |
| `ConnectUiHost`          | The Service a page's Kabuki tree has of its host: `toast`, `confirm`, `copy`, `open`, and the Computers that run its Plugin.                                |
| `resolveAsset`           | Turns an Asset Ref into a URL.                                                                                                                              |
| `resolveAssets`          | Resolves every Asset Ref in a text.                                                                                                                         |

### `@kestack/connect-plugin/testing`

| Export   | What it does                                               |
| -------- | ---------------------------------------------------------- |
| `mount`  | Mounts a Plugin UI as its page does, over given Computers. |
| `run`    | Runs an Effect in a test against the mounted Plugin UI.    |
| `found`  | Waits until a read finds something.                        |
| `handle` | Wraps a read for a test to call.                           |

### `@kestack/connect-plugin/testing/node`

| Export     | What it does                                                                           |
| ---------- | -------------------------------------------------------------------------------------- |
| `serving`  | Runs a Plugin Server on a free port against a Host API played by the test, as the CLI. |
| `clientAt` | A typed client of the served Plugin's API, with its token.                             |
| `mcpAt`    | Opens an MCP session on the served Plugin and gives a function that calls one method.  |
| `TOKEN`    | The token `serving` gives the Plugin Server and its clients send.                      |

### `@kestack/connect-plugin/page-runtime`

| Export            | What it does                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `bootPage`        | Runs a Plugin UI on its own origin: asks Reach, loads its code, links its Computers and draws it.              |
| `devPage`         | Runs a page in fake mode, its Plugin Server in the tab on fake Computers.                                      |
| `PageApp`         | Draws a page from a `PageSource`, in the host's `Frame`, with its phase.                                       |
| `DevFrame`        | A plain `Frame` for fake mode.                                                                                 |
| `devChrome`       | Plain toasts and `window.confirm`, for fake mode.                                                              |
| `reachLoop`       | Asks Reach every 10 seconds and when told to, keeping the last answer.                                         |
| `storageMemory`   | Keeps that answer in `localStorage`.                                                                           |
| `linkOver`        | Links a page to its Plugin on one Computer over the Tunnel with the plugin key, asking Reach again on a close. |
| `linkUrl`         | The WebSocket URL of the Plugin's API on one Computer.                                                         |
| `linkKey`         | The plugin key one Computer gave.                                                                              |
| `asksAgain`       | Whether a closed link means Reach should be asked again.                                                       |
| `loadCode`        | Fetches `ui.mjs` and `ui.css`, checks their sha256 and links their shared modules.                             |
| `memoryCodeCache` | Keeps loaded code in memory, for tests.                                                                        |
| `CodeUnavailable` | The error for code that could not be loaded, and whether its Computer is away.                                 |
| `lend`            | Lends a page the host's shared modules.                                                                        |
| `shimOf`          | The module that re-exports one lent module.                                                                    |
| `phaseOf`         | Where a page is: opening, signed out, offline, no Computer, unreachable, failed or ready.                      |
| `computerCount`   | How many Computers running the Plugin Reach gave.                                                              |
| `computersOf`     | Reads Reach's answer as `PluginComputers`.                                                                     |
| `uiHostOver`      | Builds `ConnectUiHost` over a page's source and its host's chrome.                                             |
| `pageLayer`       | Everything a page's tree is given.                                                                             |
| `fakeSource`      | A page's source over fake Computers.                                                                           |
| `FAKE_COMPUTERS`  | The three fake Computers: Ada-MacBook, Studio, and Basement NAS, away.                                         |
| `FAKE_HASH`       | The Version hash fake mode reports.                                                                            |
| `AUTH_PATH`       | `/auth`, where a Connect says where to sign in.                                                                |
| `signInUrl`       | The sign-in URL that comes back to the page.                                                                   |
| `refusedOf`       | Reads a refused Reach call.                                                                                    |

### `@kestack/connect-plugin/build`

| Export           | What it does                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `buildPackage`   | Builds one Plugin's folder into a Version in `dist/package/` and writes its `plugin.json`.       |
| `pluginVite`     | The Vite config a Plugin's page is built with: React, Tailwind and the source condition.         |
| `SHARED_MODULES` | The modules `ui.mjs` leaves to the page's host.                                                  |
| `SERVER_ENTRY`   | `src/server/index.ts`, whose default export is the Plugin Server.                                |
| `UI_ENTRY`       | `src/ui/page.tsx`, whose default export is `PluginUi.define(…)`.                                 |
| `UI_STYLES`      | `src/ui/styles.css`, the page's own CSS beyond Tailwind's utilities, if it has any.              |
| `VITE_CONFIG`    | `vite.config.ts`, which the page is built with in place of `pluginVite()` when a Plugin has one. |
| `PACKAGE_DIR`    | `dist/package`, where the Version is written.                                                    |
| `VERSIONS_FILE`  | `versions.json`, whose latest Minimum CLI a Version takes unless told another.                   |
| `ANY_CLI`        | `0.0.0`, the Minimum CLI of a Plugin with neither.                                               |

## Usage

### Write a Plugin

A Plugin is `src/contract/index.ts`, its Contract, and `src/server/index.ts`, a
default export of its Server. Trimmed from `apps/connect/cli/src/tests/fixtures/echo.ts`,
which the CLI's tests run as a real Plugin, under Process and in Docker.

```ts
import { Effect, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';

export const Echo = RpcGroup.make(
  Rpc.make('remember', {
    payload: { text: Schema.String },
    success: Schema.Array(Schema.String),
  }),
);

export const EchoPlugin = Plugin.define({
  name: 'echo',
  title: 'Echo',
  about: 'Remembers notes in its data folder.',
  api: Echo,
});

export default Plugin.server(
  EchoPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('finding its notes');
    const table = yield* Plugin.table(notesTable);
    return {
      api: {
        remember: ({ text }) =>
          rememberIn(text).pipe(Effect.provideContext(table)),
      },
    };
  }),
  { tables: [notesTable] },
);
```

- `Plugin.server` takes every Std Table its Plugin Server opens in `tables`. The build writes their snapshots into the Version, so Cloud can refuse an Upload that would break the data an earlier Version stored, and `Plugin.table` refuses any table not declared, so none escapes that check.

- `serve` from `@kestack/connect-plugin/node` reads `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL` and `CONNECT_TOKEN`, answers the API at `/rpc`, the MCP at `/mcp` and the files in `PLUGIN_DATA/assets` at `/assets` (typed by name, with byte ranges) to calls with its token, and tells the Host API it is ready, or failed and why.
- `Plugin.status(text, kind)` sets the Status's line at any time: while it starts it shows beside Starting, and once it listens, the kind colours its dot green, amber or red. Becoming Ready clears a success line set while starting; a warning or danger stays. `Plugin.cannotRun` makes it Failed with that reason; `Plugin.table` opens one of its Std Tables in `PLUGIN_DATA/plugin.db`; `Plugin.directory` streams the Directory; `Plugin.assets` gives the ref of a file in its assets folder, `ref('videos/a.mp4')`, and lists them all; `Plugin.answer` maps an RPC or tool onto one root Operation of its Kabuki tree in one line, `Add: (todo) => Plugin.answer(todos.add(todo))`, keeping the Contract's own errors and making the tree's `Stopped`, which no Contract names, a defect. A Plugin hands out refs, never URLs; a Plugin UI turns one into a URL with `resolveAsset(origins, ref)`, `origins` coming with its Computers.
- A page that is a Kabuki tree, as todos is, reads with `@kestack/connect-plugin/ui`: `PluginUi.computers` and `readComputers` read every Computer of the Account that runs this Plugin, `PluginUi.rpc(contract).at(computer)` is a typed client of the Plugin on one of them or `null`, `PluginUi.gate` keeps a Replica in step with it, `PluginUi.route` builds a Route to its own pages and `PluginUi.status` opens the Plugin's Status on one Computer in the Hub, all of them over this Plugin only. Its Actors reach their host through the `ConnectUiHost` Service, `toast`, `confirm`, `copy` and `open`, as Effects in its Commands and Workers, never through React. `@kestack/connect-plugin/testing` mounts its root page under a router of its own, for a test ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `@kestack/connect-plugin/testing/node` plays the CLI for a server's tests: `serving(server, dataFolder)` runs it on a free port against a Host API that records each Status in `told`, and `clientAt(Api, at)` and `mcpAt(at)` call it with `TOKEN`. `@kestack/connect-plugin/host` holds the Host API contract itself.

### Write a Plugin's page

Every page is a Kabuki tree: `src/ui/page.tsx` default-exports
`PluginUi.define` around `PluginUi.tree`, and its View is a pure render of
the tree. Its Actors reach their own Plugin API and the page's host only
through Services, as Effects in their Commands, Workers and data reads.
Lifted from the notes Plugin's `src/ui/`.

```ts
// src/ui/page.tsx
export default PluginUi.define(
  TodosPlugin,
  PluginUi.tree(TodosPlugin, {
    page: TodosShape,
    live: Todos,
    View: TodosView,
  }),
);

// src/ui/actor-todos/actor.tsx: every Computer that runs todos
export const Todos = TodosShape.build({
  data: { computers: PluginUi.readComputers(TodosPlugin) },
  provides: {
    capabilities: [TodosReplica],
    layer: () => Replicas.layer([TodosReplica]),
  },
  children: {
    list: Actor.child(TodoList, {
      props: ({ data }) => ({ computers: data.computers.value }),
    }),
  },
});

// children/actor-todo-list/logic/commands.ts: one Computer's Plugin
const clientAt = (computer: string) =>
  Effect.flatMap(PluginUi.rpc(TodosPlugin), (rpc) => rpc.need(computer));

const Add = Replica.mutation('AddTodo', {
  uses: [TodosReplica],
  run: ({ place, title }) =>
    Effect.gen(function* () {
      const todos = yield* clientAt(place);
      const kept = yield* todos.Add({ title });
      return [yield* wireOf(place, kept)];
    }).pipe(Effect.scoped),
});
```

- A Plugin UI runs on its own origin, `<plugin>-plugin.<zone>`, in the
  shell Cloud serves there. `bootPage` asks the Cloud API, signed in, for
  every Computer that runs the Plugin and a plugin key for each, loads
  `ui.mjs` and `ui.css` by sha256, lends their shared modules, and draws
  `Page` once the code is in. Until then, and whenever it cannot, the host's
  `Frame` says why: opening, signed out, offline, no Computer runs it, its
  Computers cannot be reached, or it failed.
- A Plugin UI is opened on every Computer of the Account that runs it, and
  decides itself how to show more than one: `PluginUi.computers`,
  `rpc(<Contract>).at(computer)`, `gate` and the page's `Store`, on which
  its root Provides its Replicas
  ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `ConnectUiHost` gives every tree the host's `toast`, `confirm`, `copy`,
  `open`, and the Computers that run this Plugin: `computers`, `link` to one
  and `showStatus`. Each link carries the plugin key; one closed with 4401,
  4409 or 1006 asks Reach again, so a new key or a moved tunnel heals
  itself, and a new Version reloads the page.
- `connect-plugin dev` runs the page in fake mode with `devPage`: the real
  Plugin Server runs in the tab once per fake Computer, one of them away.

### Build a Version

```sh
pnpm -F @kestack/connect-plugin-notes build   # runs connect-plugin build
connect-plugin build apps/connect/plugins/todos --min-cli 0.0.6
```

- From `src/server/index.ts` it bundles `server.mjs`, everything inlined,
  and asks it `--describe` for the name, title, `about`, `mcp` and `uses` of
  `plugin.json`, and for the std-toolkit snapshot of each table it declares,
  which it writes to `tables.json`, hashed like every other file. It copies
  the Plugin's `icon.svg`, when it has one, beside them.
- When the Plugin has `src/ui/page.tsx`, it builds `ui.mjs` and `ui.css`:
  every import in `SHARED_MODULES` is written as `connect-shared:<module>`,
  for the page's host to point at its own copy, and `ui.css` holds only the
  Tailwind utilities its sources use. An import of `@kestack/*`, `react*` or
  `effect*` left out of `SHARED_MODULES` is bundled, with a warning.
- `plugin.json` gets each file's sha256, the shared modules `ui.mjs`
  imports, and `minCli` from `--min-cli`, else the latest in
  `versions.json`, else `0.0.0`.
- A Plugin's own `vite.config.ts`, `defineConfig(pluginVite())` with more
  on it, replaces the page's default config.

### Test it

```sh
pnpm -F @kestack/connect-plugin test
```

- `src/kit/tests/node.test.ts` runs a sample Plugin Server as the CLI would, against a Host API played by the test.
- `src/kit/tests/runtime.test.ts` checks the page runtime: Reach asked again on a closed link, link URLs and keys, code checked by sha256, shared modules lent.
- `src/kit/tests/page.test.tsx` draws a page over a page source: every Computer, Reach's changes, the Plugin's API on one Computer, each phase, and a reload on a new Version.
- The contracts' tests check the Tunnel paths, the Version Log, `plugin.json` and the token check; `src/packages/tests/` checks Version paths and loading.
