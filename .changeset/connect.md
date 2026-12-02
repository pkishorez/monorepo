---
'@kestack/connect': patch
---

`@kestack/connect` is now Connect v2, a rewrite: `ke-connect` signs a Computer in, opens a Cloudflare tunnel, reports its Heartbeat to Connect Cloud (`@kestack/connect-cloud`) and runs the Plugin Instances Connect Cloud lists for it. Nothing of v1 carries over, and the package is private until it is published again.

**Breaking**

- v1 is gone: its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors, the `code` Plugin built into it and the Cloud Connect Worker. Connect Cloud is its own package, `@kestack/connect-cloud`, and `VersionGap` lives in `@kestack/rpc-toolkit/rpc/version-gap`.
- The package is private and releases on its own, no longer with the toolkits.
- Everything of a Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`, with each Instance's data in `plugins/<plugin>/<instance>/data/`; Releases are cached in `~/.cache/kestack/connect/releases/<sha256>.mjs`. Nothing carries over from v1's `connections/` folders.
- The Heartbeat goes to Connect Cloud at `/rpc/heartbeat`, and its Reports are v3, with every Instance's Status.
- The tunnel serves the Computer API at `/rpc` and each Instance at `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp`, in place of v1's `/<plugin>/<sha256>/rpc`.

**Minor**

- `ke-connect` runs each Instance Connect Cloud lists through its Runner, as a process or in Docker, as a Plugin Server on `127.0.0.1` and a port it picks, given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL` and a new `CONNECT_TOKEN` on every start.
- The Docker Runner runs `node:24-alpine` as the User with every capability dropped, no new privileges and a read-only root; only `/tmp` and the Instance's data folder at `/data` can be written. With no Docker running, the Instance is Failed with "Docker is not available".
- A Plugin Status is `Preparing`, `Starting` with the line it is on, `Ready`, `Failed` with why, or `Stopped`; a Failed one waits for Restart instead of being started again.
- `@kestack/connect/plugin` writes a Plugin: `Plugin.define({ name, about, api, tools? })` and `Plugin.server(contract, make)`, where `make` uses `Plugin.table`, `Plugin.starting`, `Plugin.cannotRun`, `Plugin.directory` and `Plugin.assets`. A Plugin with no MCP tools is a valid `AnyPluginServer`.
- `@kestack/connect/plugin/node` serves a Plugin on `PLUGIN_LISTEN` behind `CONNECT_TOKEN`: its API at `/rpc`, its MCP at `/mcp` and its assets at `/assets`, keeping its Std Tables in SQLite in `PLUGIN_DATA`. `@kestack/connect/plugin/tab` runs the same server in a browser tab on IndexedDB, for fake mode.
- `@kestack/connect/host` is the Host API, `SetStatus` and `Directory` over HTTP, answered once for every Instance by its token. The Directory streams every Computer of the User with its tunnel URL and Key and each one's Instances, with their Status and the URLs of their API and MCP.
- `@kestack/connect/computer` is the Computer API on the tunnel: `ReportNow`, `Statuses` for every Instance, and `Log` and `Restart`, which take `{ plugin, name }`.
- Every Instance serves its data folder's `assets` folder at `/plugin-assets/<computer id>/<plugin>/<instance>/<file>`, with no Key, from any origin and with byte ranges, so a video seeks. A Plugin hands out Asset Refs, never URLs, and `resolveAsset` and `resolveAssets` turn one into a URL with the `origins` every Instance list carries.
- `@kestack/connect/plugin/ui` is the kit for a Plugin's screens, pages under `/plugins/<name>`: `PluginUi.make(contract, { title, icon, page, live, View, Nested, replicas })`, `PluginUi.instances` and `readInstances`, `PluginUi.rpc(contract).at(instance)`, a typed client or `null` while it cannot be reached, `PluginUi.gate`, `PluginUi.route`, `PluginUi.status` and `PluginLinks`. `@kestack/connect/plugin/testing` mounts a Plugin UI as the App does.
- `@kestack/connect/release-log` holds the `ReleaseLog` Schema, with each Release's `minConnect`, `about` and `mcp`. A Release whose `minConnect` is newer than this `ke-connect` is not run, and `ke-connect` exits 75 when Connect Cloud finds it older than its Minimum Connect.
- The commands are `serve [name]`, `list`, the new `stop`, and `remove <name>`, which keeps the Instances' data in `plugins/` unless given `--delete-data`.
- Custom Plugins: `ke-connect` reads `<computer>/custom/` every three seconds and runs each folder with a `manifest.json`, a `plugin.mjs` and a `ui.html` as the Instance `custom-<name>/default` on the Process Runner. Their Statuses stay out of every Report.
- The Computer API lists Custom Plugins with `Customs`, a stream of each one's title, what it is about, its sha256s and its Status, and gives a page with `CustomPage`, or `NoSuchCustom`.
- `@kestack/connect/plugin/custom`: the Sandbox API a Custom Plugin's page is served (`Watch`, `Navigate`, `Toast`, `Confirm`, `Copy`, `Open`), the manifest's Schema, and `sandboxDocument` and `SANDBOX` for drawing a page in a sandboxed iframe.
- `@kestack/connect/plugin/sandbox`: `connect(group)` gives a page in a Sandbox a client of the Sandbox API and one of its own Plugin API, over two `MessagePort`s; `/react` wraps it as `makeSandbox`.
- `inTab` takes `wire: 'json'`, serving a Plugin over a `MessageChannel` with JSON encoding, so a relay can reach it as it reaches a real one.

**Patch**

- `ke-connect` checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server the token on each call, in time that does not depend on how much of it matches.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, so the monorepo runs it from `src` with no build first.
- `pnpm dev` runs Connect on fakes of every Service; `dev:real` runs a real Computer against this branch's Connect Cloud, keeping its data in `KE_CONNECT_DEV_HOME` when set, and `pnpm dev:pr` connects this machine to a pull request's own Connect.
