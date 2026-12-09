# @kestack/connect-plugin

What a Connect Plugin is and the kit to build one: its Contract, the Host API and Link paths it meets, and the helpers that serve it, draw its screens, test it and build it into a Package

## Big picture

Every Plugin, in `apps/connect/plugins/`, is built on this package and on
nothing of `ke-connect`. It holds three things.
`src/contract` says what a Plugin is, running nothing: the Plugin Contract,
its names and Status, the Package (`plugin.json`) a Release ships as, the
Release Log, the Host API and the five variables between `ke-connect` and a
Plugin Server, the Link paths on a Computer's tunnel, and a Plugin page's
address and the Reach API it asks Connect, with the exact list of shared
modules the page's host lends it. `src/kit` builds on it: `serve` runs a
Plugin Server under `ke-connect`, `inTab` runs it in a tab for fake mode,
`PluginUi` makes its page, `bootPage` runs that page on its own origin,
`mount` tests a Plugin UI as the page mounts it, and `serving` plays `ke-connect` for a Plugin Server's tests. `src/build` is the `connect-plugin` bin: it builds one
Plugin's folder into its Package.

[`@kestack/connect`](../cli/README.md) (`ke-connect`) and
[`@kestack/connect-cloud`](../cloud/README.md) import the same contracts
from here, so a Plugin and the programs that run it agree on one copy.
Dependencies only point down: nothing here imports `ke-connect`. The words
are in [../CONTEXT.md](../CONTEXT.md); why a Plugin is shaped this way is in
[../docs/adr/](../docs/adr/), above all 0020 (a server on the address it is
given), 0024 (the Release Log), 0033 (a Plugin ships as a Package) and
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
| `Plugin.server`     | Pairs a Contract with the Effect that builds its handlers: the Plugin Server.                                   |
| `Plugin.table`      | Opens one of the Plugin's Std Tables from its host.                                                             |
| `Plugin.status`     | Sets the Status Line, any text with a kind (success, warning or danger), at any time.                           |
| `Plugin.directory`  | Streams the Directory: every Computer of the User and its Instances.                                            |
| `Plugin.assets`     | Gives the Asset Ref of a file in the Instance's assets folder, and lists them all.                              |
| `Plugin.cannotRun`  | Fails the Plugin Server with the reason its Status shows.                                                       |
| `Plugin.answer`     | Hands a root Operation's answer or stream to an RPC or tool, a stopped Kabuki tree becoming a defect.           |
| `Plugin.caller`     | Reads which Plugin's page calls an `http` route, from the `ke-connect-caller` header.                           |
| `PluginCannotRun`   | The error a Plugin Server fails with when it cannot run.                                                        |
| `ConnectServerHost` | The Service a host gives a Plugin Server: its tables, Status, Directory and assets.                             |
| `Directory`         | The Schema of the Directory.                                                                                    |
| `DirectoryComputer` | The Schema of one Computer in the Directory.                                                                    |
| `DirectoryInstance` | The Schema of one Instance in the Directory, with the URLs of its API and MCP.                                  |
| `PluginName`        | A Plugin's name, a lowercase folder name of up to 63 characters.                                                |
| `InstanceName`      | An Instance's name, shaped as a Plugin's.                                                                       |
| `PluginHash`        | A sha256 in hex, naming a Release.                                                                              |
| `PluginStatus`      | Where one Instance is: Preparing, Starting, Ready, Failed or Stopped, with its Status Line.                     |
| `StatusKind`        | The kind of a Status Line: success, warning or danger.                                                          |
| `statusTone`        | The dot one Status is drawn with: ready, busy, failed or idle.                                                  |
| `statusLine`        | The words one Status is said in: its Status Line, else where it is.                                             |
| `InstanceStatuses`  | Every Instance's Status, by Plugin and then Instance name.                                                      |
| `statusOf`          | Reads one Instance's Status from `InstanceStatuses`, or `null`.                                                 |
| `assetsPath`        | The Asset Ref prefix of one Instance's assets folder.                                                           |
| `resolveAsset`      | Turns an Asset Ref into a URL on its Computer's tunnel, or `null` while it cannot be reached.                   |
| `resolveAssets`     | Resolves every Asset Ref in a text.                                                                             |
| `PluginPackage`     | The Schema of `plugin.json`: name, title, about, MCP, `minConnect`, each file's sha256 and its shared modules.  |
| `PluginPackageJson` | `PluginPackage` read from and written to JSON text.                                                             |
| `packageHash`       | The sha256 in hex of a `plugin.json`'s bytes, which names the Package.                                          |
| `PackageFile`       | The Schema of the file names a Package may ship.                                                                |
| `PACKAGE_FILE`      | `plugin.json`.                                                                                                  |
| `SERVER_FILE`       | `server.mjs`, the Plugin Server.                                                                                |
| `UI_FILE`           | `ui.mjs`, the Plugin UI.                                                                                        |
| `UI_CSS_FILE`       | `ui.css`, the Plugin UI's styles.                                                                               |
| `PackageFiles`      | The Schema of `plugin.json`'s `files`: each file's sha256.                                                      |
| `PluginUses`        | The Schema of the Plugins a page may reach: a list of names, or `*`.                                            |
| `ICON_FILE`         | `icon.svg`, the Plugin's icon, copied from the Plugin's folder.                                                 |
| `SHARED_MODULES`    | The exact modules the App lends a page; `ui.mjs` leaves them out and imports them as `connect-shared:`.         |
| `SharedModule`      | The Schema of one of them, as `plugin.json`'s `shared` lists them.                                              |
| `SHARED_SCHEME`     | `connect-shared:`, what `ui.mjs` writes before each shared module it imports.                                   |
| `sharedSpecifier`   | The specifier `ui.mjs` imports one shared module by.                                                            |
| `sharedIn`          | Every shared module a `ui.mjs` imports.                                                                         |
| `linkShared`        | Points each shared import of a `ui.mjs` at the module the App gives for it.                                     |

### `@kestack/connect-plugin/host`

| Export              | What it does                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `HostApi`           | The Host API `ke-connect` serves every Plugin Server: `SetStatus` and the `Directory` stream. |
| `HostStatus`        | What a Plugin Server tells: a Line with its kind, Ready, or Failed with why.                  |
| `UnknownToken`      | The error for a call whose token no running Instance holds.                                   |
| `HOST_PATH`         | Where the Host API answers, `/rpc`.                                                           |
| `Directory`         | The Schema of the Directory.                                                                  |
| `DirectoryComputer` | The Schema of one Computer in the Directory.                                                  |
| `DirectoryInstance` | The Schema of one Instance in the Directory.                                                  |
| `PluginEnv`         | The names of the five variables a Plugin Server is given.                                     |
| `TOKEN_HEADER`      | The header that carries `CONNECT_TOKEN`, `connect-token`.                                     |
| `sameSecret`        | Compares a given token with the one held, in constant time.                                   |
| `RPC_PATH`          | Where a Plugin Server answers its API, `/rpc`.                                                |
| `MCP_PATH`          | Where a Plugin Server answers its MCP, `/mcp`.                                                |
| `DESCRIBE_FLAG`     | `--describe`, which makes a Plugin Server print its Contract and exit.                        |

### `@kestack/connect-plugin/link`

| Export            | What it does                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------- |
| `pluginPath`      | The path of one Instance's API or MCP on a tunnel, `/plugins/<plugin>/<instance>/<sha256>/…`. |
| `pluginOfPath`    | Reads a Plugin path back into its Plugin, Instance, sha256 and door, or `null`.               |
| `assetsPath`      | The Asset Ref prefix of one Instance's assets folder.                                         |
| `assetsOfPath`    | Reads an Asset Ref back into its Computer, Plugin, Instance and file, or `null`.              |
| `resolveAsset`    | Turns an Asset Ref into a URL on its Computer's tunnel, or `null`.                            |
| `resolveAssets`   | Resolves every Asset Ref in a text.                                                           |
| `ASSETS_PREFIX`   | `/plugin-assets`, where every Asset Ref starts.                                               |
| `ASSETS_DOOR`     | `/assets`, where a Plugin Server serves its assets folder.                                    |
| `COMPUTER_PATH`   | `/rpc`, where the Computer API answers on a tunnel.                                           |
| `HEALTH`          | `/health`, the tunnel's reachability check.                                                   |
| `PROTOCOL`        | `ke-connect`, the WebSocket subprotocol every Link offers.                                    |
| `KEY_PREFIX`      | `key.`, the prefix of the subprotocol that carries the Key.                                   |
| `KEY_HEADER`      | `ke-connect-key`, the header that carries the Key over HTTP.                                  |
| `keyProtocols`    | The subprotocols that carry a Key on a WebSocket.                                             |
| `KEY_EXPIRED`     | The close code for a Key no longer held.                                                      |
| `keyExpired`      | Whether a close was for an expired Key.                                                       |
| `PLUGIN_MISMATCH` | The close code for a Link to a Release the Instance does not run.                             |
| `PluginMismatch`  | The Schema of that close's reason: the Release the Instance runs.                             |
| `mismatchReason`  | Writes that close's reason.                                                                   |
| `mismatchOf`      | Reads a close as a mismatch, or `null`.                                                       |
| `DEFAULT_ORIGINS` | The page origins a Computer lets in unless told otherwise.                                    |
| `allowsOrigin`    | Makes a check of an origin against a list of patterns.                                        |

### `@kestack/connect-plugin/release-log`

| Export           | What it does                                                                       |
| ---------------- | ---------------------------------------------------------------------------------- |
| `ReleaseLog`     | The Schema of a Plugin's `releases.json`: its name and every Release, latest last. |
| `ReleaseLogJson` | `ReleaseLog` read from and written to JSON text.                                   |
| `LoggedRelease`  | The Schema of one Release in the log.                                              |
| `Version`        | The Schema of a version such as `0.12.0`.                                          |
| `latestOf`       | The latest Release of a log.                                                       |
| `minConnectFor`  | The `minConnect` of a new Release, or why it is refused.                           |
| `belowMinimum`   | Whether a version is older than a minimum.                                         |

### `@kestack/connect-plugin/packages`

| Export            | What it does                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| `PACKAGES_PATH`   | `/registry/packages`, where Connect Cloud serves each Package file.                              |
| `filePath`        | A Package file's path, `/registry/packages/<hash>/<file>`.                                       |
| `fileUrl`         | That path under a base URL.                                                                      |
| `fileOfPath`      | Reads a path back into its hash and file, or `null`.                                             |
| `PackageFileName` | The Schema of the files a Package may be asked for: `plugin.json` and the files it names.        |
| `contentTypeOf`   | The content type a file is served with.                                                          |
| `fileResponse`    | A file as a `Response`, cached for good, or 404.                                                 |
| `loadPackage`     | Reads a Package file by file, checking each against `plugin.json` and `plugin.json` by its hash. |
| `verify`          | Checks bytes against a sha256.                                                                   |
| `fetchBytes`      | Fetches a file, failing with `FetchFailed`.                                                      |

### `@kestack/connect-plugin/page`

| Export             | What it does                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| `pageOfHost`       | Reads a page's host, `[<stage>-]<plugin>[--<computer tag>]-plugin.<zone>`, or `null`.               |
| `pageHost`         | Writes a page's host back.                                                                          |
| `connectHost`      | The host of the Connect a page belongs to, `[<stage>-]connect.<zone>`.                              |
| `placeOfConnect`   | Reads a Connect host into its stage and zone.                                                       |
| `pageOrigin`       | The origin of a Plugin's page, from its Connect's origin.                                           |
| `samePlace`        | Whether a page and a Connect are of the same stage and zone.                                        |
| `computerTag`      | The ten hex characters that name a Computer in a Local Plugin's page host.                          |
| `isPagePluginName` | Whether a name can be a page host's Plugin.                                                         |
| `pluginKey`        | Signs a plugin key: which page may reach which Computer, until when.                                |
| `callerOfKey`      | The Plugin a key was signed for.                                                                    |
| `mayReach`         | Whether a caller may reach a Plugin, given what it uses.                                            |
| `ReachApi`         | The Reach API a page asks its Connect, signed in: `Reach`.                                          |
| `Reached`          | Its answer: the Plugin, its title, where its code is, and each Computer with its key and Instances. |
| `ReachedComputer`  | One Computer in that answer.                                                                        |
| `ReachedInstance`  | One Instance in that answer.                                                                        |
| `PageCode`         | Where a page's `ui.mjs` and `ui.css` are, and whether they need the key.                            |
| `NotAPage`         | The error for a call from no page's origin.                                                         |
| `REACH_PATH`       | `/rpc/reach`.                                                                                       |
| `PAGE_PREFIX`      | `/plugin-page`, where a page's own files are asked of its Connect.                                  |
| `PAGE_HEADER`      | `ke-connect-page`, the page host those files are for.                                               |

### `@kestack/connect-plugin/node`

| Export                | What it does                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `serve`               | Runs a Plugin Server under `ke-connect` from its five variables, and tells the Host API how it is. |
| `listen`              | Runs a Plugin Server on a given place, for a test or a host of its own.                            |
| `placeFromEnv`        | Reads the five variables into a place.                                                             |
| `NotStartedByConnect` | The error when the variables are missing.                                                          |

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
| `PluginUi.instances`     | Streams every Computer of the Account and its Instances of this Plugin.                                                                                     |
| `PluginUi.readInstances` | Reads them once.                                                                                                                                            |
| `PluginUi.rpc`           | A typed client of one Instance, or `null` while it cannot be reached.                                                                                       |
| `PluginUi.api`           | The typed client of the one Instance a Local Plugin's page is opened on, for its Commands and Workers.                                                      |
| `PluginUi.gate`          | Keeps a Replica in step with an Instance.                                                                                                                   |
| `PluginUi.status`        | Opens one of its Instances' Status Page in Connect.                                                                                                         |
| `PageShell`              | Lays out a Plugin's page as every Plugin's is: the top spacing, a header with its title, subtitle and actions, the content's gutter and a dock at the foot. |
| `PluginUnreachable`      | The error for an Instance that cannot be reached.                                                                                                           |
| `PluginInstances`        | The Schema of every Computer and its Instances, with whether the list is live.                                                                              |
| `UiComputer`             | The Schema of one Computer in that list.                                                                                                                    |
| `UiInstance`             | The Schema of one Instance in that list.                                                                                                                    |
| `FlatInstance`           | The Schema of one Instance with its Computer beside it.                                                                                                     |
| `flatOf`                 | Flattens the list into Instances.                                                                                                                           |
| `keyOf`                  | The key of one Instance, `<computer>/<name>`.                                                                                                               |
| `atOf`                   | Reads a key back into its Computer and name.                                                                                                                |
| `Origins`                | The Schema of each Computer's tunnel origin.                                                                                                                |
| `PluginStatus`           | Where one Instance is.                                                                                                                                      |
| `StatusKind`             | The kind of a Status Line: success, warning or danger.                                                                                                      |
| `statusTone`             | The dot one Status is drawn with.                                                                                                                           |
| `statusLine`             | The words one Status is said in.                                                                                                                            |
| `ConnectUiHost`          | The Service a page's Kabuki tree has of its host: `toast`, `confirm`, `copy`, `open`, and its own Instances.                                                |
| `InstanceApi`            | The Service behind `PluginUi.api`: the one Instance's client, given by `PluginUi.tree`.                                                                     |
| `instanceApi`            | Builds `InstanceApi` from a Contract and a protocol, for a test that mounts a one-Instance tree.                                                            |
| `resolveAsset`           | Turns an Asset Ref into a URL.                                                                                                                              |
| `resolveAssets`          | Resolves every Asset Ref in a text.                                                                                                                         |

### `@kestack/connect-plugin/testing`

| Export   | What it does                                               |
| -------- | ---------------------------------------------------------- |
| `mount`  | Mounts a Plugin UI as its page does, over given Instances. |
| `run`    | Runs an Effect in a test against the mounted Plugin UI.    |
| `found`  | Waits until a read finds something.                        |
| `handle` | Wraps a read for a test to call.                           |

### `@kestack/connect-plugin/testing/node`

| Export     | What it does                                                                                |
| ---------- | ------------------------------------------------------------------------------------------- |
| `serving`  | Runs a Plugin Server on a free port against a Host API played by the test, as `ke-connect`. |
| `clientAt` | A typed client of the served Plugin's API, with its token.                                  |
| `mcpAt`    | Opens an MCP session on the served Plugin and gives a function that calls one method.       |
| `TOKEN`    | The token `serving` gives the Plugin Server and its clients send.                           |

### `@kestack/connect-plugin/page-runtime`

| Export            | What it does                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| `bootPage`        | Runs a Plugin's page on its own origin: asks Reach, loads its code, links its Instances and draws it.           |
| `devPage`         | Runs a page in fake mode, its Plugin Server in the tab on fake Computers.                                       |
| `PageApp`         | Draws a page from a `PageSource`, in the host's `Frame`, with its phase.                                        |
| `DevFrame`        | A plain `Frame` for fake mode.                                                                                  |
| `devChrome`       | Plain toasts and `window.confirm`, for fake mode.                                                               |
| `reachLoop`       | Asks Reach every 10 seconds and when told to, keeping the last answer.                                          |
| `storageMemory`   | Keeps that answer in `localStorage`.                                                                            |
| `linkOver`        | Links a page to one Instance over its Computer's tunnel with the plugin key, asking Reach again when it closes. |
| `linkUrl`         | The WebSocket URL of one Instance's API.                                                                        |
| `linkKey`         | The plugin key one Computer gave.                                                                               |
| `asksAgain`       | Whether a closed link means Reach should be asked again.                                                        |
| `loadCode`        | Fetches `ui.mjs` and `ui.css`, checks their sha256 and links their shared modules.                              |
| `memoryCodeCache` | Keeps loaded code in memory, for tests.                                                                         |
| `CodeUnavailable` | The error for code that could not be loaded, and whether its Computer is away.                                  |
| `lend`            | Lends a page the host's shared modules.                                                                         |
| `shimOf`          | The module that re-exports one lent module.                                                                     |
| `phaseOf`         | Where a page is: opening, signed out, offline, no Computer, unreachable, failed or ready.                       |
| `instanceCount`   | How many Instances of the Plugin Reach gave.                                                                    |
| `instancesOf`     | Reads Reach's answer as `PluginInstances`.                                                                      |
| `uiHostOver`      | Builds `ConnectUiHost` over a page's source and its host's chrome.                                              |
| `pageLayer`       | Everything a page's tree is given.                                                                              |
| `fakeSource`      | A page's source over fake Computers.                                                                            |
| `FAKE_COMPUTERS`  | The three fake Computers: Ada-MacBook, Studio, and Basement NAS, away.                                          |
| `FAKE_HASH`       | The Release hash fake mode reports.                                                                             |
| `AUTH_PATH`       | `/auth`, where a Connect says where to sign in.                                                                 |
| `signInUrl`       | The sign-in URL that comes back to the page.                                                                    |
| `refusedOf`       | Reads a refused Reach call.                                                                                     |

### `@kestack/connect-plugin/build`

| Export           | What it does                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `buildPackage`   | Builds one Plugin's folder into `dist/package/` and writes its `plugin.json`.                    |
| `pluginVite`     | The Vite config a Plugin's page is built with: React, Tailwind and the source condition.         |
| `SHARED_MODULES` | The modules `ui.mjs` leaves to the page's host.                                                  |
| `SERVER_ENTRY`   | `src/server/index.ts`, whose default export is the Plugin Server.                                |
| `UI_ENTRY`       | `src/ui/page.tsx`, whose default export is `PluginUi.define(…)`.                                 |
| `UI_STYLES`      | `src/ui/styles.css`, the page's own CSS beyond Tailwind's utilities, if it has any.              |
| `VITE_CONFIG`    | `vite.config.ts`, which the page is built with in place of `pluginVite()` when a Plugin has one. |
| `PACKAGE_DIR`    | `dist/package`, where the Package is written.                                                    |
| `RELEASES_FILE`  | `releases.json`, whose latest `minConnect` a Package takes unless told another.                  |
| `ANY_CONNECT`    | `0.0.0`, the `minConnect` of a Plugin with neither.                                              |

## Usage

### Write a Plugin

A Plugin is `src/contract/index.ts`, its Contract, and `src/server/index.ts`, a
default export of its Server. Trimmed from `apps/connect/cli/src/tests/fixtures/echo.ts`,
which `ke-connect`'s tests run as a real Plugin, under Process and in Docker.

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
);
```

- `serve` from `@kestack/connect-plugin/node` reads `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL` and `CONNECT_TOKEN`, answers the API at `/rpc`, the MCP at `/mcp` and the files in `PLUGIN_DATA/assets` at `/assets` (typed by name, with byte ranges) to calls with its token, and tells the Host API it is ready, or failed and why.
- `Plugin.status(text, kind)` sets the Status Line at any time: while it starts it shows beside Starting, and once it listens, the kind colours its dot green, amber or red. Becoming Ready clears a success line set while starting; a warning or danger stays. `Plugin.cannotRun` makes it Failed with that reason; `Plugin.table` opens one of its Std Tables in `PLUGIN_DATA/plugin.db`; `Plugin.directory` streams the Directory; `Plugin.assets` gives the ref of a file in its assets folder, `ref('videos/a.mp4')`, and lists them all; `Plugin.answer` maps an RPC or tool onto one root Operation of its Kabuki tree in one line, `Add: (todo) => Plugin.answer(todos.add(todo))`, keeping the Contract's own errors and making the tree's `Stopped`, which no Contract names, a defect. A Plugin hands out refs, never URLs; a Plugin UI turns one into a URL with `resolveAsset(origins, ref)`, `origins` coming with its Instances.
- A page that is a Kabuki tree, as todos is, reads with `@kestack/connect-plugin/ui`: `PluginUi.instances` and `readInstances` read every Computer of the Account and its Instances, `PluginUi.rpc(contract).at(instance)` is a typed client for one of them or `null`, `PluginUi.gate` keeps a Replica in step with it, `PluginUi.route` builds a Route to its own pages and `PluginUi.status` opens an Instance's Status Page, all of them over this Plugin's own Instances only. Its Actors reach their host through the `ConnectUiHost` Service, `toast`, `confirm`, `copy` and `open`, as Effects in its Commands and Workers, never through React. `@kestack/connect-plugin/testing` mounts its root page under a router of its own, for a test ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `@kestack/connect-plugin/testing/node` plays `ke-connect` for a server's tests: `serving(server, dataFolder)` runs it on a free port against a Host API that records each Status in `told`, and `clientAt(Api, at)` and `mcpAt(at)` call it with `TOKEN`. `@kestack/connect-plugin/host` holds the Host API contract itself.

### Write a Plugin's page

Every page is a Kabuki tree: `src/ui/page.tsx` default-exports
`PluginUi.define` around `PluginUi.tree`, and its View is a pure render of
the tree. Its Actors reach their own Plugin API and the page's host only
through Services, as Effects in their Commands, Workers and data reads.
Lifted from the notes Plugin's `src/ui/`.

```ts
// src/ui/page.tsx
export default PluginUi.define(
  NotesPlugin,
  PluginUi.tree(NotesPlugin, {
    page: NotesShape,
    live: Notes,
    View: NotesView,
  }),
);

// src/ui/actor-notes/logic/workers.ts: its notes, from the one Instance
export const data = {
  notes: {
    read: ({ set }) =>
      Effect.gen(function* () {
        const api = yield* PluginUi.api(NotesPlugin);
        yield* Stream.runForEach(api.Watch(), (notes) => set(listed(notes)));
      }),
  },
};

// src/ui/actor-notes/children/actor-note-editor/logic/commands.ts
export const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String, title: Schema.String }),
  run: ({ id, title }) =>
    Effect.gen(function* () {
      const host = yield* ConnectUiHost;
      const sure = yield* host.confirm({
        title: `Delete “${titleOf({ title })}”?`,
        body: 'It is deleted from this Computer, for every device.',
        confirm: 'Delete',
        destructive: true,
      });
      if (!sure) return;
      const api = yield* PluginUi.api(NotesPlugin);
      yield* Effect.ignore(api.Remove({ id }));
      return { _tag: 'Deleted' as const };
    }),
});
```

- A page runs on its own origin, `<plugin>-plugin.<zone>`, in the shell its
  Connect serves there. `bootPage` asks the Reach API, signed in, for every
  Computer and Instance of the Plugin and a plugin key for each, loads
  `ui.mjs` and `ui.css` by sha256, lends their shared modules, and draws
  `Page` once the code is in. Until then, and whenever it cannot, the host's
  `Frame` says why: opening, signed out, offline, no Computer runs it, its
  Computers cannot be reached, or it failed.
- An official Plugin's page is opened on every Instance of the Account:
  `PluginUi.instances`, `rpc(<Contract>).at(instance)`, `gate` and the page's
  `Store`, on which its root Provides its Replicas. A Local Plugin's page is
  opened on one Instance: `PluginUi.api(<Contract>)` is its client
  ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `ConnectUiHost` gives every tree the host's `toast`, `confirm`, `copy`,
  `open`, and this Plugin's own Instances: `instances`, `link` to one and
  `showStatus`. Each link carries the plugin key; one closed with 4401, 4409
  or 1006 asks Reach again, so a new key or a moved tunnel heals itself, and
  a new Release reloads the page.
- `connect-plugin dev` runs the page in fake mode with `devPage`: the real
  Plugin Server runs in the tab once per fake Computer, one of them away.

### Build it into a Package

```sh
pnpm -F @kestack/connect-plugin-notes build   # runs connect-plugin build
connect-plugin build apps/connect/plugins/todos --min-connect 0.0.6
```

- From `src/server/index.ts` it bundles `server.mjs`, everything inlined,
  and asks it `--describe` for the name, title, `about`, `mcp` and `uses` of
  `plugin.json`. It copies the Plugin's `icon.svg`, when it has one, beside
  them.
- When the Plugin has `src/ui/page.tsx`, it builds `ui.mjs` and `ui.css`:
  every import in `SHARED_MODULES` is written as `connect-shared:<module>`,
  for the page's host to point at its own copy, and `ui.css` holds only the
  Tailwind utilities its sources use. An import of `@kestack/*`, `react*` or
  `effect*` left out of `SHARED_MODULES` is bundled, with a warning.
- `plugin.json` gets each file's sha256, the shared modules `ui.mjs`
  imports, and `minConnect` from `--min-connect`, else the latest in
  `releases.json`, else `0.0.0`.
- A Plugin's own `vite.config.ts`, `defineConfig(pluginVite())` with more
  on it, replaces the page's default config.

### Test it

```sh
pnpm -F @kestack/connect-plugin test
```

- `src/kit/tests/node.test.ts` runs a sample Plugin Server as `ke-connect` would, against a Host API played by the test.
- `src/kit/tests/runtime.test.ts` checks the page runtime: Reach asked again on a closed link, link URLs and keys, code checked by sha256, shared modules lent.
- `src/kit/tests/page.test.tsx` draws a page over a page source: every Instance, Reach's changes, one Instance's API, each phase, and a reload on a new Release.
- The contracts' tests check the Link paths, the Release Log, `plugin.json` and the token check; `src/packages/tests/` checks Package paths and loading.
