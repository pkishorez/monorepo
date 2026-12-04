---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new: what a Connect Plugin is and the kit to build one, the package every Plugin builds on, and whose contracts `ke-connect` and Connect Cloud import.

**Minor**

- `@kestack/connect-plugin` is the Plugin Contract (`Plugin.define`, with the Plugin's name, title, about, API and MCP tools, `Plugin.server`, `Plugin.table`, `Plugin.status`, `Plugin.directory`, `Plugin.assets`, `Plugin.cannotRun`, `Plugin.answer`), a Plugin's names and Status, Asset Refs, and the Package: `PluginPackage`, the Schema of `plugin.json`, `packageHash`, its file names and `SHARED_MODULES`, the modules the App lends a page.
- `Plugin.status(text, kind)` sets the Status Line at any time, any text with a kind, success, warning or danger: it shows beside Starting while the Plugin Server starts, and once it listens its kind colours the dot green, amber or red. `statusTone` and `statusLine` say how one Status is drawn and in what words, so every screen agrees.
- `Plugin.answer` maps an RPC or MCP tool onto one Operation of the server's Kabuki tree in one line, `Add: (todo) => Plugin.answer(todos.add(todo))`, for an Effect or a Stream: it keeps the Contract's own errors and turns the tree's `Stopped`, which no Contract names, into a defect.
- `./host` is the Host API with the five variables a Plugin Server is given, `./link` the paths and Key rules on a Computer's tunnel, `./release-log` the `ReleaseLog` Schema, and `./sandbox-api` the Sandbox API a page speaks to the App, with what the App needs to draw a Sandbox.
- `./node` serves a Plugin Server under `ke-connect`, `./tab` runs it in a browser tab for fake mode, `./testing` mounts a Plugin's Kabuki page under a router of its own for a test, over a fake `ConnectUiHost` whose fields `host` may replace, and `./testing/node` plays `ke-connect` for a server's tests: `serving` runs it on a free port against a Host API that records each Status, and `clientAt` and `mcpAt` call it with `TOKEN`.
- `./ui` makes a page: `PluginUi.define` for `src/ui/page.tsx` and `PluginUi.tree`, the page's Kabuki tree, with `PluginUi.instances`, `rpc`, `api`, `gate`, `route` and `status`. Its Actors reach the App through `ConnectUiHost`: the App's state, `toast`, `confirm`, `copy` and `open`, and this Plugin's own Instances, `instances`, a `link` to one and `showStatus`; a page reaches no other Plugin. On a page opened on one Instance that list is empty and offline, and `InstanceApi` with `PluginUi.api` reaches the Instance. The root page Provides its Replicas itself, on the Account's `Store`. `HostProvider` connects a page to the App, the same in the App's own page and in a Sandbox, and keeps that connection open until the page's tree has stopped, so a call made as the page closes still arrives. `./sandbox` and `./sandbox/react` connect a page in a Sandbox to the App.
- The `connect-plugin build` bin, and `./build`, build one Plugin's folder into its Package in `dist/package/`: `server.mjs`, and for a page `ui.mjs` and `ui.css`, which import the shared modules as `connect-shared:` for the App to lend, and `ui.html`, the whole page for a Sandbox. `plugin.json` carries the Plugin's title and names each file by its sha256, with `icon.svg` copied from the Plugin's folder. The Plugin Server's entry is `src/server/index.ts`.

**Breaking**

- `Plugin.table` takes a made StdTable, after std-toolkit's ADR 0009: define the table, define its entities, then `StdTable.make(table, { … })`, and call its entities through it (`notesTable.notes.insert(…)`). The host binds it: `SQLite.bind` under `ke-connect`, `IDB.bind` in a tab.
- The Plugin Server's host is `ConnectServerHost`, which was `PluginHost`, and its Service type `ConnectServerHostService`, which was `PluginHostService` (ADR 0035).
- A page's host is `ConnectUiHost`, which was `Host`, with `ConnectUiHostService`, which was `HostService`. It also holds what a page took from `PluginLinks`, for this Plugin alone: `instances`, `link(at)` and `showStatus(at)`. A page no longer has `PluginLinks`, which stays between the App and the kit, and `AccountHost` is `{ own, store }`.
- `PluginUi.tree` and `mount` take no `replicas`: the page's root Provides its Replicas as Capabilities.
- A Plugin's Contract is `src/contract/index.ts`, which was `src/plugin.ts`; its `./api` door and the two monoverse exceptions point at it.
