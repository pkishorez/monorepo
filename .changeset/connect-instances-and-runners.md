---
'@kestack/connect': patch
---

`ke-connect` runs the Instances Connect Cloud lists, each through its Runner, as a process or in Docker. Each Instance is a Plugin Server on `127.0.0.1` and a port `ke-connect` picks, given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `CONNECT_URL` and a new `CONNECT_TOKEN` on every start; it tells its Status on the Host API, answered once over HTTP for every Instance. The tunnel passes `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp` to it with its token. Docker runs `docker run --rm` attached in `node:24-alpine` as the User, and an Instance on Docker with no Docker running is Failed with "Docker is not available". A Release whose `minConnect` is newer than this `ke-connect` is not run. `@kestack/connect/host` exports the Host API contract, and a Plugin with no MCP tools is a valid `AnyPluginServer`.

**Breaking**

- Everything of a Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`, with each Instance's data in `plugins/<plugin>/<instance>/data/`; Releases are cached in `~/.cache/kestack/connect/releases/<sha256>.mjs`. Nothing carries over from the old `connections/` folders.
- The Computer API's `Log` and `Restart` take `{ plugin, name }`, and `Statuses` streams every Instance's Status. Heartbeat Reports are v3.
- `remove --delete-data` deletes the Computer's whole folder; without it, `plugins/` is kept.
