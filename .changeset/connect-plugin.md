---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new. It defines what a Connect Plugin is and gives you the kit to build one. Every Plugin builds on it, and `ke-connect` and Connect Cloud import its contracts.

**Breaking**

- Pass `Plugin.table` a made StdTable, following std-toolkit's ADR 0009. Define the table, define its entities, then call `StdTable.make(table, { … })`.
- Call a table's entities through the made table, for example `notesTable.notes.insert(…)`.
- The host binds the table: `SQLite.bind` under `ke-connect`, `IDB.bind` in a tab.
- Rename `PluginHost` to `ConnectServerHost` and `PluginHostService` to `ConnectServerHostService` for a Plugin Server's host (ADR 0035).
- Rename `Host` to `ConnectUiHost` and `HostService` to `ConnectUiHostService` for a page's host.
- `ConnectUiHost` now holds what a page took from `PluginLinks`, for this Plugin only: `instances`, `link(at)` and `showStatus(at)`.
- A page no longer has `PluginLinks`. It stays between the App and the kit.
- `AccountHost` is now `{ own, store }`.
- `PluginUi.tree` and `mount` no longer take `replicas`. The page's root Provides its Replicas as Capabilities.
- Move a Plugin's Contract from `src/plugin.ts` to `src/contract/index.ts`. Its `./api` door and the two monoverse exceptions point at it.

**Minor**

- The Plugin Contract is `Plugin.define`, with the Plugin's name, title, about, API and MCP tools.
- The Contract also has `Plugin.server`, `Plugin.table`, `Plugin.status`, `Plugin.directory`, `Plugin.assets`, `Plugin.cannotRun` and `Plugin.answer`.
- The package defines a Plugin's names and Status, and Asset Refs.
- It defines the Package: `PluginPackage`, the Schema of `plugin.json`, `packageHash`, and the Package's file names.
- `SHARED_MODULES` lists the modules the App lends a page.
- `Plugin.status(text, kind)` sets the Status Line at any time. The kind is success, warning or danger.
- While the Plugin Server starts, the Status Line shows beside Starting. Once it listens, its kind colours the dot green, amber or red.
- `statusTone` and `statusLine` say how a Status is drawn and in what words, so every screen agrees.
- `Plugin.answer` maps an RPC or MCP tool onto one Operation of the server's Kabuki tree in one line, for example `Add: (todo) => Plugin.answer(todos.add(todo))`.
- `Plugin.answer` works for an Effect or a Stream. It keeps the Contract's own errors, and turns the tree's `Stopped`, which no Contract names, into a defect.
- `./host` is the Host API, with the five variables a Plugin Server is given.
- `./link` has the paths and Key rules on a Computer's tunnel.
- `./release-log` has the `ReleaseLog` Schema.
- `./sandbox-api` is the Sandbox API a page uses to talk to the App, with what the App needs to draw a Sandbox.
- `./node` serves a Plugin Server under `ke-connect`.
- `./tab` runs a Plugin Server in a browser tab for fake mode.
- `./testing` mounts a Plugin's Kabuki page under its own router for a test, over a fake `ConnectUiHost`. Its `host` option can replace any of the fake's fields.
- `./testing/node` stands in for `ke-connect` in a server's tests.
- `serving` runs the server on a free port against a Host API that records each Status.
- `clientAt` and `mcpAt` call the server with `TOKEN`.
- `./ui` makes a page. `PluginUi.define` is for `src/ui/page.tsx`, and `PluginUi.tree` is the page's Kabuki tree.
- `./ui` also has `PluginUi.instances`, `rpc`, `api`, `gate`, `route` and `status`.
- A page's Actors reach the App through `ConnectUiHost`. It gives the App's state, `toast`, `confirm`, `copy` and `open`.
- `ConnectUiHost` also gives this Plugin's own Instances: `instances`, a `link` to one, and `showStatus`.
- A page cannot reach any other Plugin.
- On a page opened on one Instance, the `instances` list is empty and offline. `InstanceApi` with `PluginUi.api` reaches that Instance.
- The root page Provides its own Replicas, on the Account's `Store`.
- `HostProvider` connects a page to the App, the same way in the App's own page and in a Sandbox.
- `HostProvider` keeps the connection open until the page's tree has stopped, so a call made as the page closes still arrives.
- `./sandbox` and `./sandbox/react` connect a page in a Sandbox to the App.
- The `connect-plugin build` bin, and `./build`, build one Plugin's folder into its Package in `dist/package/`.
- The Package has `server.mjs`. A Plugin with a page also gets `ui.mjs` and `ui.css`, which import the shared modules as `connect-shared:` for the App to lend.
- `ui.html` is the whole page, for a Sandbox.
- `plugin.json` carries the Plugin's title and names each file by its sha256.
- `plugin.json` may say which other Plugins its page `uses`, or `'*'` for all. `PluginUses` and `PackageFiles` are its Schemas.
- `icon.svg` is copied from the Plugin's folder.
- The Plugin Server's entry is `src/server/index.ts`.
