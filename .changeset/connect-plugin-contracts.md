---
'@kestack/connect': patch
---

A Plugin is a server on the address it is given. `@kestack/connect/plugin` defines one with `Plugin.define({ name, about, api, tools? })` and `Plugin.server(contract, make)`, where `make` builds the API and tool handlers with `Plugin.table`, `Plugin.starting` and `Plugin.directory`. `@kestack/connect/plugin/node` serves it on `PLUGIN_LISTEN`, behind `CONNECT_TOKEN`, keeps its tables in `PLUGIN_DATA`, and sets its Status on the Host API at `CONNECT_URL`. `@kestack/connect/release-log` holds the `ReleaseLog` Schema, with each Release's `minConnect`, `about` and `mcp`.

**Breaking**

- A Plugin runs as named Instances: the Heartbeat's Report and Answer, the Directory, the Computer API's `Log` and `Restart`, and a Link's path (`/plugins/<plugin>/<instance>/<sha256>/`) name the Instance.
- A Plugin Status is `Preparing`, `Starting` with a line, `Ready`, `Failed` with why, or `Stopped`.
- The Host API is `SetStatus` and `Directory` over HTTP; `Self`, the socket variables (`KE_SOCKET`, `KE_HOST_SOCKET`, `KE_DATA`, `KE_STATE`, `KE_CACHE`) and IPC are gone.
- `Plugin.contract` and the old `Plugin.server` parts are replaced, and `PluginLinks` hands out Instances.
