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
- Every Release a Plugin runs is kept once in `~/.cache/kestack/connect/packages/<plugin>/<version>/`.
- Nothing carries over from v1's `connections/` folders.
- The Heartbeat goes to Cloud at `/rpc/heartbeat`. Its Report is v8: the Computer's kind (`mac`, `linux` or `windows`) and, for each Plugin, its Release, title, reach, Status and the line saying why a newer Release is not taken. Its answer is v6 and lists the Plugins this Computer runs, each with its source, whether it is on and running, its Runner and its Credential.
- It has no door to import: it is the `ke-connect` bin. The Heartbeat's contract is in `@kestack/connect-protocol`, which Cloud shares, so Cloud no longer imports the CLI.
- Build a Plugin on `@kestack/connect-plugin`. The CLI takes each Plugin's newest Release from its GitHub repo: the release tagged `<plugin>@<semver>` with the asset `<plugin>-<version>.tgz`. It checks every file before it keeps it. A local folder is built by `ke-connect build` and runs as `local-<content hash>`, built again when its files change.
- Cloud's Minimum CLI is 0.0.7. An older CLI fetched single files that no longer exist.
- The `minConnect` key in `package.json` is now `minCli`.
- The tunnel answers only calls the Worker signed in `ke-connect-forward` with the Computer Key, the current one or the one before it, for 60 seconds. Any other call gets 401; only `/health` needs no signature.
- It serves each Plugin at `/plugins/<plugin>/ui/*` from its Release, and passes `/plugins/<plugin>/rpc`, `/mcp` and `/files/*` to its process, streamed both ways with byte ranges. The `/plugins/<plugin>/<sha256>/…` paths, plugin keys, the open `/http` door and Assets at `/plugin-assets/…` are gone.
- The `--origin` flag of `serve` is removed: no browser page calls a Computer any more.
- The Computer API's `Log` and `Restart` take `{ plugin }`, and `Statuses` gives one Status per Plugin.
- A Plugin's Docker container is now named `ke-connect_<computer>_<plugin>`.
- A Version's `plugin.json` names its Minimum CLI as `minCli`.

**Minor**

- Each Release's `tables.json` is kept beside the Plugin's data folder, in `plugins/<plugin>/tables/<version>.json`. A newer Release whose tables cannot read what is stored is not taken: the Plugin keeps its Release, and the Hub shows why, such as `0.0.4 not taken: it can't read the data todos keeps here (…); run ke-connect update todos --force to take it and set that data aside`.
- A forced update sets the Plugin's `plugin.db` and its `-wal`, `-shm` and `-journal` aside as `plugin.<previous version>.db`, never onto a name already taken, and starts afresh, logging it. Nothing is deleted.

- A Release is `plugin.json` plus the files it names by sha256: `server.mjs`, `ui.mjs`, `ui.css`, `icon.svg`, `tables.json` and its assets. The CLI runs its `server.mjs`.
- The CLI runs each Plugin that Cloud lists through its Runner, as a process or in Docker.
- Each Plugin runs as a Plugin Server on `127.0.0.1`, on a port the CLI picks.
- A Plugin Server is given `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_COMPUTER`, `CONNECT_URL`, the Credential Cloud signed for it in `CONNECT_CREDENTIAL`, and a new `CONNECT_TOKEN` on every start. It asks the Host API's `Credential` for the newest one, which follows each answer.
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
- The Host API, `SetStatus` and `Credential`, is answered once for every Plugin, by its token.
- A Release whose Minimum CLI is newer than this CLI is not run.
- The CLI exits with code 75 when Cloud finds it older than its Minimum CLI.
- `ke-connect` runs this Computer; `--name` (default `main`) picks which. `stop`, `list` and `forget` (the old `remove <name>`) act on this machine's Computers. `forget` keeps the Plugins' data.
- `add <source>` puts a Plugin on your list, from `github.com/<owner>/<repo>#<plugin>` or a local folder, made absolute.
- `remove <plugin>` takes it off your list. `--delete-data` also deletes this Computer's `plugins/<plugin>/`, after you confirm or with `--yes`, and only while the Computer is stopped. It is the only command that deletes Plugin data.
- `plugins` lists your Plugins and, for each, its Status, Version and any newer Version not taken on this Computer.
- `update <plugin> --force` takes a Version whose tables would break the data, after it says what will be set aside and you confirm or pass `--yes`.
- `build [folder]` builds a Plugin into `dist/package/`, as `connect-plugin build` did. `check [folder]` runs its types, its tests, a build, and its tables against the last build, or else the newest GitHub Release when `package.json` names a repository.
- These commands use this Computer's Sign-in, or sign in with a device code.
- Before it runs any Plugin, the CLI moves Plugin data from the earlier one-folder-per-Instance layout once: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/`, unless something of that name is already there. `default/` goes once it is empty. Nothing is deleted. Any other old folder is left alone, with a warning in the log.

**Patch**

- A local folder's hash no longer walks into `node_modules`, `dist` or dot folders before leaving them out. In the monorepo it took 45 seconds, long enough to stop the Heartbeat and drop the Computer offline.
- The `upload`, `yours` and `delete` commands are removed with Cloud's Upload API.
- When cloudflared cannot open the tunnel, the log now gives its reason, not only its exit code.
- A rate limit (429) from Cloudflare's quick tunnels is now explained in plain words. It is retried every two minutes instead of every five seconds.
- The CLI checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server checks the token on each call, in constant time. The time no longer depends on how much of the token matches.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source. The monorepo runs it from `src` with no build step.
- `pnpm dev` runs the CLI against fakes of every Service.
- `dev:real` runs a real Computer against this branch's Cloud. It keeps its data in `KE_CONNECT_DEV_HOME` when that is set.
- In the monorepo, `pnpm dev:pr` from `apps/connect/dev` connects this machine to a pull request's own Connect.
- At start, `serve` deletes what older versions kept in the cache. A file still in use no longer stops `serve`: it is left, with a warning, for a later start.
- The log and messages say CLI, Cloud and Hub, the words Connect now uses.
- The CLI takes the Heartbeat, the Host API, the forward signature and the package checks from `@kestack/connect-protocol`.
- `ke-connect build` makes a Plugin page that looks like the Hub: `ui.css` now carries the theme of `@kestack/web-platform`, light and dark, Inter, and the classes of the components the UI draws with. Before, it only referenced the theme, so a built page had no colors at all.
- `ke-connect build` always bundles React for production. Built inside a process whose `NODE_ENV` was not `production`, such as a test, `ui.mjs` called React's development JSX and the page did not open.
- A Plugin's server may be a folder: `ke-connect build` and `check` take `src/server.ts` or `src/server/index.ts`, and the UI from `src/ui/index.tsx` or `src/ui/index.ts`. `check` says which files it built from.
