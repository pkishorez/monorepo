---
'@kestack/connect': patch
---

`@kestack/connect` is Connect v2, a full rewrite. The CLI, `ke-connect`, makes a machine one of your Computers: it signs in, opens a Cloudflare tunnel, sends its Heartbeat to Cloud (`@kestack/connect-cloud`), and runs the Plugins on your Plugin list, each at most once, from their Releases. Nothing from v1 carries over.

**Breaking**

- v1 is gone: its `code`, `cloud`, `browser`, `fake`, `worker` and `dev` doors, and the `code` Plugin built into it. The package has no door to import, only the `ke-connect` bin, and releases on its own, not with the toolkits.
- Update every Computer: Cloud's Minimum CLI is 0.0.7, and an older CLI is told to update. `package.json`'s `minConnect` is now `minCli`, and `VersionGap` lives in `@kestack/rpc-toolkit/rpc/version-gap`.
- A Computer keeps everything in one folder, `~/.local/share/kestack/connect/<computer>/`. Nothing carries over from v1's `connections/` folders.
- The tunnel answers only calls Cloud's Worker signed in `ke-connect-forward` with the Computer Key, the current one or the one before it, for 60 seconds; anything else but `/health` gets 401. The `--origin` flag is gone: no browser page calls a Computer.

**Running Plugins**

- The Heartbeat goes to Cloud's `/rpc/heartbeat` every 5 minutes, and at once when something changes or Cloud asks. `--heartbeat` sets how often. A Computer that stops says so. It reports the Computer's kind (`mac`, `linux` or `windows`), its tunnel, and for each Plugin its Release, title, reach, Status and why a newer Release is not taken. Cloud answers with the Plugins to run, each with its Source, Runner and Credential.
- A Plugin comes from GitHub, the newest Release tagged `<plugin>@<version>` with the asset `<plugin>-<version>.tgz`, or from a local folder, which the CLI builds and runs as `local-<content hash>`, again when its files change. Every file is checked against `plugin.json` before it is kept, once, in `~/.cache/kestack/connect/packages/<plugin>/<version>/`.
- Each Plugin runs as a process or in Docker (`node:24-alpine` as you, every capability dropped, a read-only root, only `/tmp` and `/data` writable), on `127.0.0.1` and a port the CLI picks. It gets `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_COMPUTER`, `CONNECT_URL`, `CONNECT_CREDENTIAL` and a new `CONNECT_TOKEN` on every start, and reports its Status and asks for its newest Credential on the Host API.
- A Status is Preparing, Starting with the Plugin's line, Ready, Failed with why, or Stopped. A Failed Plugin waits for a restart. A Release that needs a newer CLI, or Docker when it is not running, is Failed, saying why.
- The tunnel serves each Plugin's UI at `/plugins/<plugin>/ui/*` from its Release, and streams `/plugins/<plugin>/rpc`, `/mcp` and `/files/*` to the Plugin, with byte ranges.
- A Plugin's data is `plugins/<plugin>/data/`, beside its `plugin.log`. The CLI never reads it. Before it takes a newer Release, it compares the Release's `tables.json` with the ones kept from every Release it ran there, in `plugins/<plugin>/tables/`; one that would break the stored data is held, and the Hub shows why, such as `0.0.4 not taken: it can't read the data todos keeps here (…); run ke-connect update todos --force to take it and set that data aside`.
- Before it runs any Plugin, the CLI moves data from the earlier one-folder-per-Plugin-run layout once: each entry of `plugins/<plugin>/default/` moves up into `plugins/<plugin>/` unless that name is taken. Nothing is deleted.

- The tunnel tells what each Plugin is doing on `/plugins/<plugin>/live`, a line that stays open, and of every Plugin on `/plugins/connect/live`.

**Commands**

- `ke-connect` runs this Computer; `--name` (default `main`) picks which. `stop`, `list` and `forget`, v1's `remove <name>`, act on this machine's Computers; `forget` keeps the Plugins' data.
- `add <source>` puts a Plugin on your list, from `github.com/<owner>/<repo>#<plugin>` or a local folder. `remove <plugin>` takes it off; with `--delete-data` it also deletes this Computer's `plugins/<plugin>/`, after you confirm, only while the Computer is stopped. It is the one command that deletes Plugin data.
- `plugins` lists your Plugins and how each runs here: its Status, Version and any newer Version not taken.
- `update <plugin> --force` takes a Release whose tables would break the data, after it says what is set aside: `plugin.db` and its `-wal`, `-shm` and `-journal` are renamed beside themselves, never onto a taken name, and nothing is deleted.
- `build [folder]` builds a Plugin into `dist/package/`: `server.mjs` with everything it imports, `ui.mjs` and `ui.css` with their own React and the Hub's theme, `icon.svg`, `tables.json` and `plugin.json`. With `--tgz` it also packs `dist/<plugin>-<version>.tgz`, the asset of its Release, versioned by the folder's `package.json`.
- `check [folder]` runs a Plugin's types, its tests, a build, and its tables against the last build, or else the newest Release of the repository its `package.json` names.
- Commands that edit your list use this Computer's Sign-in, or sign in with a device code.

**Patch**

- A rate limit (429) from Cloudflare's quick tunnels is explained in plain words and retried every two minutes, and a tunnel that cannot open logs why.
- Tokens are compared in constant time.
- A Plugin's Releases are found by its tags, so a repository with any number of Releases still gives the newest one. A tag whose Release has no `<plugin>-<version>.tgz` is refused, saying so, and the running Release keeps running.
- At start, `ke-connect` deletes what older versions kept in its cache; a file still in use is left, with a warning.
- `pnpm dev` runs the CLI against fakes of every Service, and `dev:real` runs a real Computer against a branch's Cloud, keeping its data in `KE_CONNECT_DEV_HOME` when set.
- A Plugin added from a local folder gets a new Version when a workspace package it is built from changes, such as the kit, not only its own folder.
- A Plugin's `plugin.json` and its report carry `takesLinks`, so the Hub knows which apps take shared links.
