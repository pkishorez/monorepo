---
'@kestack/connect': patch
---

`@kestack/connect` is now Connect v2, a full rewrite. The CLI, run as `ke-connect`, signs a Computer in, opens a Cloudflare tunnel, and sends its Heartbeat to Cloud (`@kestack/connect-cloud`). It runs the Plugins that Cloud lists for it, each at most once. Nothing from v1 carries over.

**Breaking**

- v1 is gone. Its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors are removed.
- The `code` Plugin that was built into v1 is removed.
- The Cloud Connect Worker is removed. Cloud is now its own package, `@kestack/connect-cloud`.
- `VersionGap` now lives in `@kestack/rpc-toolkit/rpc/version-gap`.
- The package now releases on its own, not with the toolkits.
- All of a Computer's files are in one folder, `~/.local/share/kestack/connect/<computer>/`.
- A Plugin runs at most once on a Computer. Its data is in `plugins/<plugin>/data/` and its log in `plugins/<plugin>/plugin.log`.
- Every Version a Plugin runs is cached once in `~/.cache/kestack/connect/packages/<hash>/`. It is removed after a day unused.
- Nothing carries over from v1's `connections/` folders.
- The Heartbeat goes to Cloud at `/rpc/heartbeat`. It is v6 and carries one Status per Plugin. Its answer is v5 and lists the Plugins this Computer runs by Plugin id, each Version saying whether it is `fresh`.
- The only door is `./computer`. The Heartbeat's contract and the Upload's are in `@kestack/connect-protocol`, which Cloud shares, so Cloud no longer imports the CLI.
- A Plugin of the User's own runs under its Plugin id, `<name>--<owner tag>`: its data folder, its Asset Refs, its calls at `/plugins/<id>/<sha256>/…`, its Plugin key, Status and place in the Directory all use it, so it never shares data with an Official Plugin of the same name.
- Build a Plugin on `@kestack/connect-plugin`. The CLI fetches and checks its Version with `@kestack/connect-plugin/packages`.
- Cloud's Minimum CLI is 0.0.7. An older CLI fetched single files that no longer exist.
- The `minConnect` key in `package.json` is now `minCli`.
- The tunnel serves the Computer API at `/rpc`.
- It serves each Plugin at `/plugins/<plugin>/<sha256>/rpc` and `/mcp`, in place of v1's `/<plugin>/<sha256>/rpc`.
- The Computer API's `Log` and `Restart` take `{ plugin }`, and `Statuses` gives one Status per Plugin.
- A Plugin's Docker container is now named `ke-connect_<computer>_<plugin>`.
- A Version's `plugin.json` names its Minimum CLI as `minCli`.

**Minor**

- `ke-connect upload <folder> [--force]` Uploads a Plugin built by `connect-plugin build` as a new Version of one of the User's own, up to 10 MB, and prints its id and hash. Cloud refuses one whose tables break what an earlier Version stored, with the table, entity and change; `--force` takes it anyway, starting its tables afresh on every Computer.
- `ke-connect yours` lists the User's own Plugins, and `ke-connect delete <plugin>` deletes one after asking, or at once with `--yes`.
- These sign in as the Computer `--name` does, `main` unless given, or with a device code, and call Cloud's Upload API at `/rpc/upload`.
- Before a Computer first runs a fresh Version, it sets the Plugin's `plugin.db` and its `-wal`, `-shm` and `-journal` aside as `plugin.<previous hash>.db`, logging it. Its Assets stay and nothing is deleted.

- A Version is `plugin.json` plus the files it names by sha256. It is named by its hash and the URL of the Cloud that serves it.
- The CLI fetches an Official Plugin's Version from Cloud, checks every file, and runs its `server.mjs`.
- The CLI runs each Plugin that Cloud lists through its Runner, as a process or in Docker.
- Each Plugin runs as a Plugin Server on `127.0.0.1`, on a port the CLI picks.
- A Plugin Server is given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL`, and a new `CONNECT_TOKEN` on every start.
- The Docker Runner runs `node:24-alpine` as the User, with every capability dropped, no new privileges and a read-only root.
- In Docker, only `/tmp` and the Plugin's data folder at `/data` can be written.
- When Docker is not running, the Plugin is Failed with "Docker is not available".
- A Status is one of:
  - `Preparing`.
  - `Starting`, with the Plugin's latest line.
  - `Ready`, with the line and kind it set once it listens.
  - `Failed`, with why.
  - `Stopped`.
- A Failed Plugin waits for Restart. It is not started again on its own.
- When a Plugin turns Ready, a success line set while starting is cleared. A warning or danger line stays.
- The Computer API on the tunnel has `ReportNow`, `Statuses`, `Log` and `Restart`.
- Every Plugin serves the `assets` folder in its data folder at `/plugin-assets/<computer id>/<plugin>/<file>`.
- These Assets need no Key, work from any origin, and support byte ranges, so a video can seek.
- The Host API, `SetStatus` and `Directory`, is answered once for every Plugin, by its token.
- The Directory streams every Computer of the User with its tunnel URL and Key, and its Plugins with their Status and the URLs of their API and MCP.
- A Version whose Minimum CLI is newer than this CLI is not run.
- The CLI exits with code 75 when Cloud finds it older than its Minimum CLI.
- The commands are `serve [name]`, `list`, the new `stop`, and `remove <name>`.
- `remove <name>` keeps the Plugins' data in `plugins/` unless you pass `--delete-data`.
- A Plugin UI calls Plugins with a plugin key, `<plugin>.<mac>`, made from the Computer's Key, never with the Key itself. The current Key's and the previous one's are taken.
- A plugin key opens `/plugins/<plugin>/<sha256>/rpc` and `/mcp`, over HTTP or a WebSocket, of its own Plugin and of each Plugin its `plugin.json` `uses`. It never opens the Computer API.
- Every call the tunnel passes to a Plugin names its caller in `ke-connect-caller`: the Plugin of a plugin key, or `connect` for the Key. A `ke-connect-caller` the caller sent is dropped.
- `/plugins/<plugin>/<sha256>/http/*` reaches that Plugin's `/http/*` with no Key, from any origin, with any method, streamed both ways and over a WebSocket. The Plugin decides who it answers.
- The tunnel's CORS answers let a Plugin UI send `traceparent`, `tracestate` and `b3` beside its key.
- Before it runs any Plugin, the CLI moves Plugin data from the earlier one-folder-per-Instance layout once: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/`, unless something of that name is already there. `default/` goes once it is empty. Nothing is deleted. Any other old folder is left alone, with a warning in the log.

**Patch**

- When cloudflared cannot open the tunnel, the log now gives its reason, not only its exit code.
- A rate limit (429) from Cloudflare's quick tunnels is now explained in plain words. It is retried every two minutes instead of every five seconds.
- The CLI checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server checks the token on each call, in constant time. The time no longer depends on how much of the token matches.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source. The monorepo runs it from `src` with no build step.
- `pnpm dev` runs the CLI against fakes of every Service.
- `dev:real` runs a real Computer against this branch's Cloud. It keeps its data in `KE_CONNECT_DEV_HOME` when that is set.
- In the monorepo, `pnpm dev:pr` from `apps/connect/dev` connects this machine to a pull request's own Connect.
- At start, `serve` deletes what older versions kept in the cache. A file still in use no longer stops `serve`: it is left, with a warning, for a later start.
- The log and messages say CLI, Cloud and Hub, the words Connect now uses.
- The CLI takes the Host API, the Tunnel's paths and the registry's from `@kestack/connect-protocol`, and runs a Plugin from its source through `@kestack/connect-plugin/server`.
