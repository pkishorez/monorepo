---
'@kestack/connect-plugin': patch
---

`@kestack/connect-plugin` is new: what a Connect Plugin is and the kit to build one, the package every Plugin builds on, and whose contracts `ke-connect` and Connect Cloud import.

**Minor**

- `@kestack/connect-plugin` is the Plugin Contract (`Plugin.define`, `Plugin.server`, `Plugin.table`, `Plugin.starting`, `Plugin.directory`, `Plugin.assets`, `Plugin.cannotRun`), a Plugin's names and Status, Asset Refs, and the Package: `PluginPackage`, the Schema of `plugin.json`, `packageHash`, its file names and `SHARED_MODULES`, the modules the App lends a page.
- `./host` is the Host API with the five variables a Plugin Server is given, `./link` the paths and Key rules on a Computer's tunnel, `./release-log` the `ReleaseLog` Schema, and `./sandbox-api` the Sandbox API a page speaks to the App, with what the App needs to draw a Sandbox.
- `./node` serves a Plugin Server under `ke-connect`, `./tab` runs it in a browser tab for fake mode, and `./testing` mounts a Plugin's Kabuki page under a router of its own for a test.
- `./ui` makes a page: `PluginUi.define` for `src/ui/page.tsx`, `PluginUi.hooks` for a page on one Instance, `PluginUi.tree` for a page that is its own Kabuki tree, with `PluginUi.instances`, `rpc`, `gate`, `route` and `status`, and `HostProvider`, `useHost` and `useLive`, the same in the App's own page and in a Sandbox. `./sandbox` and `./sandbox/react` connect a page in a Sandbox to the App.
- The `connect-plugin build` bin, and `./build`, build one Plugin's folder into its Package in `dist/package/`: `server.mjs`, and for a page `ui.mjs` and `ui.css`, which import the shared modules as `connect-shared:` for the App to lend, and `ui.html`, the whole page for a Sandbox. `plugin.json` names each file by its sha256.

**Breaking**

- `Plugin.table` takes a made StdTable, after std-toolkit's ADR 0009: define the table, define its entities, then `StdTable.make(table, { … })`, and call its entities through it (`notesTable.notes.insert(…)`). The host binds it: `SQLite.bind` under `ke-connect`, `IDB.bind` in a tab.
