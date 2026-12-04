# @kestack/connect-plugin

What a Connect Plugin is and the kit to build one: its Contract, the Host API and Link paths it meets, and the helpers that serve it, draw its screens, test it and build it into a Package

## Big picture

Every Plugin, in `apps/connect/plugins/`, is built on this package and on
nothing of `ke-connect`. It holds three things.
`src/contract` says what a Plugin is, running nothing: the Plugin Contract,
its names and Status, the Package (`plugin.json`) a Release ships as, the
Release Log, the Host API and the five variables between `ke-connect` and a
Plugin Server, the Link paths on a Computer's tunnel, and the Sandbox API a
page speaks to the App, with the exact list of shared modules the App
lends a page. `src/kit` builds on it: `serve` runs a Plugin Server under
`ke-connect`, `inTab` runs it in a tab for fake mode, `PluginUi` makes its
page, `HostProvider` and `SandboxRoot` hand a page its host in
the App's own page or in a Sandbox, `mount` tests a Plugin UI as the
App mounts it, and `serving` plays `ke-connect` for a Plugin Server's tests. `src/build` is the `connect-plugin` bin: it builds one
Plugin's folder into its Package.

[`@kestack/connect`](../cli/README.md) (`ke-connect`) and
[`@kestack/connect-cloud`](../cloud/README.md) import the same contracts
from here, so a Plugin and the programs that run it agree on one copy.
Dependencies only point down: nothing here imports `ke-connect`. The words
are in [../CONTEXT.md](../CONTEXT.md); why a Plugin is shaped this way is in
[../docs/adr/](../docs/adr/), above all 0020 (a server on the address it is
given), 0024 (the Release Log), 0032 (a page in a Sandbox), 0033 (a
Plugin ships as a Package, drawn as its trust allows) and 0035 (its two
hosts, `ConnectServerHost` and `ConnectUiHost`). What a page that is
a Kabuki tree gets from the App, and what it does not, is in
[docs/a-kabuki-page.md](docs/a-kabuki-page.md).

## Install

```sh
pnpm add -D @kestack/connect-plugin effect react
```

- `effect`: every contract is an Effect Schema or RpcGroup, and the kit runs on Effect.
- `react`: a page is a Kabuki tree drawn with React, and `HostProvider` and `SandboxRoot` are React.
- `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`: `connect-plugin build` bundles the Plugin Server and builds the page with them.
- `tsx`: inside this monorepo the `connect-plugin` bin runs `src/build` from source; installed from npm it runs the built `dist/`.

## Exports

### `@kestack/connect-plugin`

| Export              | What it does                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `Plugin.define`     | Makes a Plugin Contract from its name, title, what it is about, its API and its MCP tools.                     |
| `Plugin.server`     | Pairs a Contract with the Effect that builds its handlers: the Plugin Server.                                  |
| `Plugin.table`      | Opens one of the Plugin's Std Tables from its host.                                                            |
| `Plugin.status`     | Sets the Status Line, any text with a kind (success, warning or danger), at any time.                          |
| `Plugin.directory`  | Streams the Directory: every Computer of the User and its Instances.                                           |
| `Plugin.assets`     | Gives the Asset Ref of a file in the Instance's assets folder, and lists them all.                             |
| `Plugin.cannotRun`  | Fails the Plugin Server with the reason its Status shows.                                                      |
| `Plugin.answer`     | Hands a root Operation's answer or stream to an RPC or tool, a stopped Kabuki tree becoming a defect.          |
| `PluginCannotRun`   | The error a Plugin Server fails with when it cannot run.                                                       |
| `ConnectServerHost` | The Service a host gives a Plugin Server: its tables, Status, Directory and assets.                            |
| `Directory`         | The Schema of the Directory.                                                                                   |
| `DirectoryComputer` | The Schema of one Computer in the Directory.                                                                   |
| `DirectoryInstance` | The Schema of one Instance in the Directory, with the URLs of its API and MCP.                                 |
| `PluginName`        | A Plugin's name, a lowercase folder name of up to 63 characters.                                               |
| `InstanceName`      | An Instance's name, shaped as a Plugin's.                                                                      |
| `PluginHash`        | A sha256 in hex, naming a Release.                                                                             |
| `PluginStatus`      | Where one Instance is: Preparing, Starting, Ready, Failed or Stopped, with its Status Line.                    |
| `StatusKind`        | The kind of a Status Line: success, warning or danger.                                                         |
| `statusTone`        | The dot one Status is drawn with: ready, busy, failed or idle.                                                 |
| `statusLine`        | The words one Status is said in: its Status Line, else where it is.                                            |
| `InstanceStatuses`  | Every Instance's Status, by Plugin and then Instance name.                                                     |
| `statusOf`          | Reads one Instance's Status from `InstanceStatuses`, or `null`.                                                |
| `assetsPath`        | The Asset Ref prefix of one Instance's assets folder.                                                          |
| `resolveAsset`      | Turns an Asset Ref into a URL on its Computer's tunnel, or `null` while it cannot be reached.                  |
| `resolveAssets`     | Resolves every Asset Ref in a text.                                                                            |
| `PluginPackage`     | The Schema of `plugin.json`: name, title, about, MCP, `minConnect`, each file's sha256 and its shared modules. |
| `PluginPackageJson` | `PluginPackage` read from and written to JSON text.                                                            |
| `packageHash`       | The sha256 in hex of a `plugin.json`'s bytes, which names the Package.                                         |
| `PackageFile`       | The Schema of the file names a Package may ship.                                                               |
| `PACKAGE_FILE`      | `plugin.json`.                                                                                                 |
| `SERVER_FILE`       | `server.mjs`, the Plugin Server.                                                                               |
| `UI_FILE`           | `ui.mjs`, the Plugin UI.                                                                                       |
| `UI_CSS_FILE`       | `ui.css`, the Plugin UI's styles.                                                                              |
| `UI_HTML_FILE`      | `ui.html`, the page in one file for a Sandbox.                                                                 |
| `ICON_FILE`         | `icon.svg`, the Plugin's icon, copied from the Plugin's folder.                                                |
| `SHARED_MODULES`    | The exact modules the App lends a page; `ui.mjs` leaves them out and imports them as `connect-shared:`.        |
| `SharedModule`      | The Schema of one of them, as `plugin.json`'s `shared` lists them.                                             |
| `SHARED_SCHEME`     | `connect-shared:`, what `ui.mjs` writes before each shared module it imports.                                  |
| `sharedSpecifier`   | The specifier `ui.mjs` imports one shared module by.                                                           |
| `sharedIn`          | Every shared module a `ui.mjs` imports.                                                                        |
| `linkShared`        | Points each shared import of a `ui.mjs` at the module the App gives for it.                                    |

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

### `@kestack/connect-plugin/sandbox-api`

| Export            | What it does                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `SandboxApi`      | The Sandbox API a page calls on the App: `Watch`, `Navigate`, `Toast`, `Confirm`, `Copy`, `Open`. |
| `SandboxState`    | What a page is told: its path, theme, palette, title and Computer.                                |
| `SandboxPath`     | The Schema of a page's path.                                                                      |
| `Theme`           | `light` or `dark`.                                                                                |
| `Tone`            | The tone of a toast.                                                                              |
| `WebAddress`      | The Schema of an address a page may open.                                                         |
| `HELLO`           | The message a page sends its parent to ask for its ports.                                         |
| `isHello`         | Whether a message is that hello.                                                                  |
| `TOKEN_META`      | The name of the meta tag that carries the page's token.                                           |
| `SANDBOX`         | The iframe's `sandbox` flags.                                                                     |
| `POLICY`          | The Content Security Policy a page runs under.                                                    |
| `sandboxDocument` | Puts the policy and the token before a page's HTML.                                               |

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

| Export                   | What it does                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `PluginUi.define`        | Makes what a Plugin's `src/ui/page.tsx` exports: its Contract's name and API, and the `Page` and `Nested` of its tree. |
| `PluginUi.tree`          | Makes a `Page` and `Nested` that run a Plugin's own Kabuki tree, its pages routed by the App's URL.                    |
| `PluginUi.route`         | A Route to one of its pages.                                                                                           |
| `PluginUi.instances`     | Streams every Computer of the Account and its Instances of this Plugin.                                                |
| `PluginUi.readInstances` | Reads them once.                                                                                                       |
| `PluginUi.rpc`           | A typed client of one Instance, or `null` while it cannot be reached.                                                  |
| `PluginUi.api`           | The typed client of the one Instance a Sandboxed page is opened on, for its Commands and Workers.                      |
| `PluginUi.gate`          | Keeps a Replica in step with an Instance.                                                                              |
| `PluginUi.status`        | Asks the App to show one of its Instances' Status.                                                                     |
| `PluginUnreachable`      | The error for an Instance that cannot be reached.                                                                      |
| `PluginLinks`            | The Service the App hands the kit: every Plugin's Instances and a Link to each. A page never has it.                   |
| `PluginInstances`        | The Schema of every Computer and its Instances, with whether the list is live.                                         |
| `UiComputer`             | The Schema of one Computer in that list.                                                                               |
| `UiInstance`             | The Schema of one Instance in that list.                                                                               |
| `FlatInstance`           | The Schema of one Instance with its Computer beside it.                                                                |
| `flatOf`                 | Flattens the list into Instances.                                                                                      |
| `keyOf`                  | The key of one Instance, `<computer>/<name>`.                                                                          |
| `atOf`                   | Reads a key back into its Computer and name.                                                                           |
| `Origins`                | The Schema of each Computer's tunnel origin.                                                                           |
| `PluginStatus`           | Where one Instance is.                                                                                                 |
| `StatusKind`             | The kind of a Status Line: success, warning or danger.                                                                 |
| `statusTone`             | The dot one Status is drawn with.                                                                                      |
| `statusLine`             | The words one Status is said in.                                                                                       |
| `ConnectUiHost`          | The Service a page's Kabuki tree has of the App: its state, `toast`, `confirm`, `copy`, `open`, and its own Instances. |
| `InstanceApi`            | The Service behind `PluginUi.api`: the one Instance's client, given by `PluginUi.tree`.                                |
| `instanceApi`            | Builds `InstanceApi` from a Contract and a protocol, for a test that mounts a one-Instance tree.                       |
| `resolveAsset`           | Turns an Asset Ref into a URL.                                                                                         |
| `resolveAssets`          | Resolves every Asset Ref in a text.                                                                                    |
| `whyOf`                  | The words of a failure, from its `why` or its message, for a Message that says what went wrong.                        |
| `HostProvider`           | Hands a page its host from its wires: the Sandbox API, its Instance, or the Account's Instances and store.             |
| `SandboxApi`             | The API the App serves a page: `Watch`, `Navigate`, `Toast`, `Confirm`, `Copy`, `Open`.                                |
| `SandboxState`           | What a page is told: its path, theme, palette, title and Computer.                                                     |
| `SandboxPath`            | The Schema of a page's path.                                                                                           |
| `Theme`                  | `light` or `dark`.                                                                                                     |
| `Tone`                   | The tone of a toast.                                                                                                   |

### `@kestack/connect-plugin/testing`

| Export   | What it does                                              |
| -------- | --------------------------------------------------------- |
| `mount`  | Mounts a Plugin UI as the App does, over given Instances. |
| `run`    | Runs an Effect in a test against the mounted Plugin UI.   |
| `found`  | Waits until a read finds something.                       |
| `handle` | Wraps a read for a test to call.                          |

### `@kestack/connect-plugin/testing/node`

| Export     | What it does                                                                                |
| ---------- | ------------------------------------------------------------------------------------------- |
| `serving`  | Runs a Plugin Server on a free port against a Host API played by the test, as `ke-connect`. |
| `clientAt` | A typed client of the served Plugin's API, with its token.                                  |
| `mcpAt`    | Opens an MCP session on the served Plugin and gives a function that calls one method.       |
| `TOKEN`    | The token `serving` gives the Plugin Server and its clients send.                           |

### `@kestack/connect-plugin/sandbox`

| Export               | What it does                                                              |
| -------------------- | ------------------------------------------------------------------------- |
| `connect`            | From a page, gets clients of the Sandbox API and of its own Plugin API.   |
| `openPorts`          | From a page, says hello to the App and gets its two ports.                |
| `applyTheme`         | Puts the App's theme and palette on the page.                             |
| `SandboxUnavailable` | The error when the page runs outside Connect, or Connect does not answer. |
| `SandboxApi`         | The Sandbox API.                                                          |
| `SandboxState`       | What a page is told.                                                      |
| `SandboxPath`        | The Schema of a page's path.                                              |
| `Theme`              | `light` or `dark`.                                                        |
| `Tone`               | The tone of a toast.                                                      |

### `@kestack/connect-plugin/sandbox/react`

| Export        | What it does                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------- |
| `SandboxRoot` | Draws a page in a Sandbox: opens its ports, follows the App's theme and gives it a `HostProvider`. |

### `@kestack/connect-plugin/build`

| Export           | What it does                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `buildPackage`   | Builds one Plugin's folder into `dist/package/` and writes its `plugin.json`.                    |
| `pluginVite`     | The Vite config a Plugin's page is built with: React, Tailwind and the source condition.         |
| `SHARED_MODULES` | The modules `ui.mjs` leaves to the App.                                                          |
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
- An official Plugin's page that is a Kabuki tree, as todos, bot, video and code are, reads with `@kestack/connect-plugin/ui`: `PluginUi.instances` and `readInstances` read every Computer of the Account and its Instances, `PluginUi.rpc(contract).at(instance)` is a typed client for one of them or `null`, `PluginUi.gate` keeps a Replica in step with it, `PluginUi.route` builds a Route to its own pages and `PluginUi.status` opens an Instance's Status Page, all of them over this Plugin's own Instances only. Its Actors reach the App through the `ConnectUiHost` Service, `toast`, `confirm`, `copy` and `open`, as Effects in its Commands and Workers, never through React. `@kestack/connect-plugin/testing` mounts its root page under a router of its own, for a test ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `@kestack/connect-plugin/testing/node` plays `ke-connect` for a server's tests: `serving(server, dataFolder)` runs it on a free port against a Host API that records each Status in `told`, and `clientAt(Api, at)` and `mcpAt(at)` call it with `TOKEN`. `@kestack/connect-plugin/host` holds the Host API contract itself.

### Write a Plugin's page

Every page is a Kabuki tree: `src/ui/page.tsx` default-exports
`PluginUi.define` around `PluginUi.tree`, and its View is a pure render of
the tree. Its Actors reach their own Plugin API and the App only through
Services, as Effects in their Commands, Workers and data reads, the same
whether the App draws the page in its own page or in a Sandbox. Lifted from
`apps/connect/plugins/notes/src/ui/`.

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

- A Local Plugin's page is opened on one Instance: `PluginUi.api(<Contract>)`
  is its client. An official Plugin's page is opened on every Instance of
  the Account: `PluginUi.instances`, `rpc(<Contract>).at(instance)`, `gate`
  and the Account's `Store`, on which its root Provides its Replicas
  ([docs/a-kabuki-page.md](docs/a-kabuki-page.md)).
- `ConnectUiHost` gives every tree the App's `state` (its path, the theme,
  its Computer), `toast`, `confirm`, `copy`, `open`, and this Plugin's own
  Instances: `instances`, `link` to one and `showStatus`. On one Instance its
  list is empty and offline. Moving between its pages is Kabuki's Router,
  routed by the path inside the Plugin.
- In the App's own page, the App renders `<HostProvider page wires>` around
  `Page` and `Nested`, its wires served in the tab; in a Sandbox,
  `SandboxRoot` gets them from the two ports the App hands the page, and
  follows the App's theme.
- `@kestack/connect-plugin/sandbox-api` holds what the App needs to draw a
  Sandbox: `sandboxDocument`, which puts the token and the Content Security
  Policy before a page, and `SANDBOX`, the iframe's `sandbox` flags.

### Build it into a Package

```sh
pnpm -F @kestack/connect-plugin-notes build   # runs connect-plugin build
connect-plugin build apps/connect/plugins/todos --min-connect 0.0.6
```

- From `src/server/index.ts` it bundles `server.mjs`, everything inlined,
  and asks it `--describe` for the name, title, `about` and `mcp` of
  `plugin.json`. It copies the Plugin's `icon.svg`, when it has one, beside
  them.
- When the Plugin has `src/ui/page.tsx`, it builds it twice. `ui.mjs` and
  `ui.css` are for component mode, in the App's own page: every import in
  `SHARED_MODULES` is written as `connect-shared:<module>`, for the App to
  point at its own copy, and `ui.css` holds only the Tailwind utilities its
  sources use. `ui.html` is for iframe mode, in a Sandbox: the same
  page in `SandboxRoot`, with everything and web-platform's styles inlined.
  An import of `@kestack/*`, `react*` or `effect*` left out of
  `SHARED_MODULES` is bundled, with a warning.
- `plugin.json` gets each file's sha256, the shared modules `ui.mjs`
  imports, and `minConnect` from `--min-connect`, else the latest in
  `releases.json`, else `0.0.0`.
- A Plugin's own `vite.config.ts`, `defineConfig(pluginVite())` with more
  on it, replaces the page's default config.
- `ke-connect plugin add <folder> [computer]` adds a built Package to a
  Computer's own registry, where it runs as a Local Plugin;
  `pnpm -F connect-dev plugin:add <name>` builds one of
  `apps/connect/plugins/` and adds it to `dev:real`'s Computer.

### Test it

```sh
pnpm -F @kestack/connect-plugin test
```

- `src/kit/tests/node.test.ts` runs a sample Plugin Server as `ke-connect` would, against a Host API played by the test.
- `src/kit/tests/page.test.tsx` draws a page on one Instance, and checks a page reaches only its own Plugin's Instances, never `PluginLinks`.
- The contracts' tests check the Link paths, the Release Log, `plugin.json` and the token check.
