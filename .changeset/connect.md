---
'@kestack/connect': patch
---

`@kestack/connect` is now Connect v2, a full rewrite. `ke-connect` signs a Computer in, opens a Cloudflare tunnel, and sends its Heartbeat to Connect Cloud (`@kestack/connect-cloud`). It runs the Plugin Instances that Connect Cloud lists for it, and the Local Plugins in its own registry. Nothing from v1 carries over.

**Breaking**

- v1 is gone. Its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors are removed.
- The `code` Plugin that was built into v1 is removed.
- The Cloud Connect Worker is removed. Connect Cloud is now its own package, `@kestack/connect-cloud`.
- `VersionGap` now lives in `@kestack/rpc-toolkit/rpc/version-gap`.
- The package now releases on its own, not with the toolkits.
- All of a Computer's files are in one folder, `~/.local/share/kestack/connect/<computer>/`.
- Each Instance's data is in `plugins/<plugin>/<instance>/data/`, and the Computer registry is in `registry/<name>/`.
- Every Package an Instance runs is cached once in `~/.cache/kestack/connect/packages/<hash>/`. It is removed after a day unused.
- Nothing carries over from v1's `connections/` folders.
- The Heartbeat goes to Connect Cloud at `/rpc/heartbeat`. Its Reports are v3 and carry the Status of every Instance.
- The doors are `./computer` and `./heartbeat`.
- Build a Plugin on `@kestack/connect-plugin`. Fetch its Package with `@kestack/connect-registry`.
- Connect Cloud's Minimum Connect is 0.0.7. An older `ke-connect` fetched single Release files that no longer exist.
- The tunnel serves the Computer API at `/rpc`.
- It serves each Instance at `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp`, in place of v1's `/<plugin>/<sha256>/rpc`.

**Minor**

- A Release is a Package: `plugin.json` plus the files it names by sha256. A Package is named by its hash and the URL of its registry.
- `ke-connect` fetches an official Package from Connect Cloud's registry, checks every file, and runs its `server.mjs`.
- `ke-connect` runs each Instance that Connect Cloud lists through its Runner, as a process or in Docker.
- Each Instance runs as a Plugin Server on `127.0.0.1`, on a port `ke-connect` picks.
- A Plugin Server is given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL`, and a new `CONNECT_TOKEN` on every start.
- The Docker Runner runs `node:24-alpine` as the User, with every capability dropped, no new privileges and a read-only root.
- In Docker, only `/tmp` and the Instance's data folder at `/data` can be written.
- When Docker is not running, the Instance is Failed with "Docker is not available".
- A Plugin Status is one of:
  - `Preparing`.
  - `Starting`, with the Plugin's latest Status Line.
  - `Ready`, with the line and kind it set once it listens.
  - `Failed`, with why.
  - `Stopped`.
- A Failed Instance waits for Restart. It is not started again on its own.
- When an Instance turns Ready, a success line set while starting is cleared. A warning or danger line stays.
- The Computer API on the tunnel has `ReportNow`, `Statuses` for every Instance, `Log` and `Restart`. `Log` and `Restart` take `{ plugin, name }`.
- It also has `AddPlugin` and `RemovePlugin` for the Computer's own registry.
- Every Instance serves the `assets` folder in its data folder at `/plugin-assets/<computer id>/<plugin>/<instance>/<file>`.
- These assets need no Key, work from any origin, and support byte ranges, so a video can seek.
- The Host API, `SetStatus` and `Directory`, is answered once for every Instance, by its token.
- The Directory streams every Computer of the User with its tunnel URL and Key, and its Instances with their Status and the URLs of their API and MCP.
- A Release whose `minConnect` is newer than this `ke-connect` is not run.
- `ke-connect` exits with code 75 when Connect Cloud finds it older than its Minimum Connect.
- The commands are `serve [name]`, `list`, the new `stop`, and `remove <name>`.
- `remove <name>` keeps the Instances' data in `plugins/` unless you pass `--delete-data`.
- `ke-connect plugin add <folder|url> [name]` adds a Local Plugin to the Computer's own registry. It takes a built Package, or the URL of a `plugin.json`.
- `plugin add` checks every file and refuses the name of an official Plugin.
- `plugin remove` and `plugin list` change and read the registry, whether or not the Computer is running.
- Each Local Plugin runs as `<name>/default` on the Process Runner within three seconds, from a snapshot in the cache.
- Each Report is v4. It lists the Local Plugins this Computer runs, each with its title, what it is about, its hash, what it uses and its files, and their Statuses.
- A Plugin page calls Instances with a plugin key, `<plugin>.<mac>`, made from the Computer's Key, never with the Key itself. The current Key's and the previous one's are taken.
- A plugin key opens `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp`, over HTTP or a WebSocket, of its own Plugin and of each Plugin its `plugin.json` `uses`. It also opens the files of its own Local Plugin's Package. It never opens the Computer API or the Registry API.
- Every call the tunnel passes to an Instance names its caller in `ke-connect-caller`: the Plugin of a plugin key, or `connect` for the Key. A `ke-connect-caller` the caller sent is dropped.
- `/plugins/<plugin>/<instance>/http/*` reaches that Instance's `/http/*` with no Key, from any origin, with any method, streamed both ways and over a WebSocket. The Plugin decides who it answers.
- The tunnel's CORS answers let a page send `traceparent`, `tracestate` and `b3` beside its key.
- The tunnel serves the Computer registry behind the Key: the Registry API at `/registry/rpc` and each file at `/registry/packages/<hash>/<file>`. The App uses it to list and draw a Local Plugin.

**Patch**

- When cloudflared cannot open the tunnel, the log now gives its reason, not only its exit code.
- A rate limit (429) from Cloudflare's quick tunnels is now explained in plain words. It is retried every two minutes instead of every five seconds.
- `ke-connect` checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server checks the token on each call, in constant time. The time no longer depends on how much of the token matches.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source. The monorepo runs it from `src` with no build step.
- `pnpm dev` runs Connect against fakes of every Service.
- `dev:real` runs a real Computer against this branch's Connect Cloud. It keeps its data in `KE_CONNECT_DEV_HOME` when that is set.
- In the monorepo, `pnpm dev:pr` from `apps/connect/dev` connects this machine to a pull request's own Connect.
- At start, `serve` deletes what older versions kept in the cache. A file still in use no longer stops `serve`: it is left, with a warning, for a later start.
