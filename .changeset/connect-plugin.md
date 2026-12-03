---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new: what a Connect Plugin is and the kit to build one, the package every Plugin builds on, and whose contracts `ke-connect` and Connect Cloud import.

**Minor**

- `@kestack/connect-plugin` is the Plugin Contract (`Plugin.define`, with the Plugin's name, title, about, API and MCP tools, `Plugin.server`, `Plugin.table`, `Plugin.status`, `Plugin.directory`, `Plugin.assets`, `Plugin.cannotRun`), a Plugin's names and Status, Asset Refs, and the Package: `PluginPackage`, the Schema of `plugin.json`, `packageHash`, its file names and `SHARED_MODULES`, the modules the App lends a page.
- `Plugin.status(text, kind)` sets the Status Line at any time, any text with a kind, success, warning or danger: it shows beside Starting while the Plugin Server starts, and once it listens its kind colours the dot green, amber or red. `statusTone` and `statusLine` say how one Status is drawn and in what words, so every screen agrees.
- `./host` is the Host API with the five variables a Plugin Server is given, `./link` the paths and Key rules on a Computer's tunnel, `./release-log` the `ReleaseLog` Schema, and `./sandbox-api` the Sandbox API a page speaks to the App, with what the App needs to draw a Sandbox.
- `./node` serves a Plugin Server under `ke-connect`, `./tab` runs it in a browser tab for fake mode, and `./testing` mounts a Plugin's Kabuki page under a router of its own for a test.
- `./ui` makes a page: `PluginUi.define` for `src/ui/page.tsx` and `PluginUi.tree`, the page's Kabuki tree, with `PluginUi.instances`, `rpc`, `api`, `gate`, `route` and `status`. Its Actors reach the App through Services: `Host` to toast, confirm, copy and open, and, on a page opened on one Instance, `InstanceApi` with `PluginUi.api`. `HostProvider` connects a page to the App, the same in the App's own page and in a Sandbox, and keeps that connection open until the page's tree has stopped, so a call made as the page closes still arrives. `./sandbox` and `./sandbox/react` connect a page in a Sandbox to the App.
- The `connect-plugin build` bin, and `./build`, build one Plugin's folder into its Package in `dist/package/`: `server.mjs`, and for a page `ui.mjs` and `ui.css`, which import the shared modules as `connect-shared:` for the App to lend, and `ui.html`, the whole page for a Sandbox. `plugin.json` carries the Plugin's title and names each file by its sha256, with `icon.svg` copied from the Plugin's folder. The Plugin Server's entry is `src/server/index.ts`.

**Breaking**

- `Plugin.table` takes a made StdTable, after std-toolkit's ADR 0009: define the table, define its entities, then `StdTable.make(table, { … })`, and call its entities through it (`notesTable.notes.insert(…)`). The host binds it: `SQLite.bind` under `ke-connect`, `IDB.bind` in a tab.
