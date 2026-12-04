---
'@kestack/connect': patch
---

`@kestack/connect` is now Connect v2, a rewrite: `ke-connect` signs a Computer in, opens a Cloudflare tunnel, reports its Heartbeat to Connect Cloud (`@kestack/connect-cloud`) and runs the Plugin Instances Connect Cloud lists for it and the Local Plugins in its own registry. Nothing of v1 carries over.

**Breaking**

- v1 is gone: its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors, the `code` Plugin built into it and the Cloud Connect Worker. Connect Cloud is its own package, `@kestack/connect-cloud`, and `VersionGap` lives in `@kestack/rpc-toolkit/rpc/version-gap`.
- The package releases on its own, no longer with the toolkits.
- Everything of a Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`, with each Instance's data in `plugins/<plugin>/<instance>/data/` and its Computer registry in `registry/<name>/`; every Package an Instance runs is cached once in `~/.cache/kestack/connect/packages/<hash>/` and pruned once unused for a day. Nothing carries over from v1's `connections/` folders.
- The Heartbeat goes to Connect Cloud at `/rpc/heartbeat`, and its Reports are v3, with every Instance's Status.
- Its doors are `./computer` and `./heartbeat`. A Plugin is built on `@kestack/connect-plugin`, and its Package is fetched with `@kestack/connect-registry`.
- Connect Cloud's Minimum Connect is 0.0.7: an older `ke-connect` fetched single Release files that no longer exist.
- The tunnel serves the Computer API at `/rpc` and each Instance at `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp`, in place of v1's `/<plugin>/<sha256>/rpc`.

**Minor**

- A Release is a Package, `plugin.json` and the files it names by sha256, named by its hash and the URL of the registry it is in. `ke-connect` fetches an official one from Connect Cloud's registry, checks every file and runs its `server.mjs`.
- `ke-connect` runs each Instance Connect Cloud lists through its Runner, as a process or in Docker, as a Plugin Server on `127.0.0.1` and a port it picks, given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL` and a new `CONNECT_TOKEN` on every start.
- The Docker Runner runs `node:24-alpine` as the User with every capability dropped, no new privileges and a read-only root; only `/tmp` and the Instance's data folder at `/data` can be written. With no Docker running, the Instance is Failed with "Docker is not available".
- A Plugin Status is `Preparing`, `Starting` with the Plugin's latest Status Line, `Ready` with the line and kind it sets once it listens, `Failed` with why, or `Stopped`; a Failed one waits for Restart instead of being started again. When it is Ready, a success line set while starting is cleared; a warning or danger stays.
- The Computer API on the tunnel: `ReportNow`, `Statuses` for every Instance, `Log` and `Restart`, which take `{ plugin, name }`, and `AddPlugin` and `RemovePlugin` for its own registry.
- Every Instance serves its data folder's `assets` folder at `/plugin-assets/<computer id>/<plugin>/<instance>/<file>`, with no Key, from any origin and with byte ranges, so a video seeks.
- The Host API, `SetStatus` and `Directory`, is answered once for every Instance by its token. The Directory streams every Computer of the User with its tunnel URL and Key and each one's Instances, with their Status and the URLs of their API and MCP.
- A Release whose `minConnect` is newer than this `ke-connect` is not run, and `ke-connect` exits 75 when Connect Cloud finds it older than its Minimum Connect.
- The commands are `serve [name]`, `list`, the new `stop`, and `remove <name>`, which keeps the Instances' data in `plugins/` unless given `--delete-data`.
- Local Plugins: `ke-connect plugin add <folder|url> [name]` adds a built Package, or the URL of a `plugin.json`, to the Computer's own registry, checking every file and refusing an official Plugin's name; `plugin remove` and `plugin list` change and read it, whether or not the Computer runs. Each runs as `<name>/default` on the Process Runner within three seconds, from a snapshot in the cache, and is never reported to Connect Cloud.
- The tunnel serves the Computer registry behind the Key: the Registry API at `/registry/rpc` and each file at `/registry/packages/<hash>/<file>`, for the App to list and draw a Local Plugin.

**Patch**

- When cloudflared cannot open the tunnel, the log names its own reason instead of only its exit code, and a rate limit from Cloudflare's quick tunnels (429) is said in plain words and tried again every two minutes instead of every five seconds.
- `ke-connect` checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server the token on each call, in time that does not depend on how much of it matches.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, so the monorepo runs it from `src` with no build first.
- `pnpm dev` runs Connect on fakes of every Service; `dev:real` runs a real Computer against this branch's Connect Cloud, keeping its data in `KE_CONNECT_DEV_HOME` when set, and `pnpm dev:pr` connects this machine to a pull request's own Connect.
- Deleting what older versions kept in the cache at start no longer stops `serve` when a file is still in use: it is left, with a warning, for a later start.
