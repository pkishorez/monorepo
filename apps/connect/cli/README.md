# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Plugins Cloud lists for it

## Big picture

The CLI, run as `ke-connect`, is four Kabuki Actors, Cli, Tunnel, Plugins and Plugin, over Services that each have a contract, a real Layer and a fake. The story, the tree of States and Messages, the Model and the words are in [CONTEXT.md](CONTEXT.md). Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md): the CLI sends it the Heartbeat from [`@kestack/connect-protocol/heartbeat`](../protocol/README.md), and its answer lists the Plugins this Computer runs, each at most once, with its source and a Credential ([ADR 0037](../docs/adr/0037-a-plugin-runs-once-on-a-computer.md), [ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).

A Plugin runs from a Release ([ADR 0044](../docs/adr/0044-plugins-are-published-as-github-releases.md)). From GitHub, the `releases` Service takes the newest release tagged `<plugin>@<semver>` with the asset `<plugin>-<version>.tgz`, asking each repo at most every ten minutes with its ETag; from a local folder it builds it with the [kit](../plugin/README.md) as `local-<content hash>`. Either is checked with `@kestack/connect-protocol/package` and kept in `~/.cache/kestack/connect/packages/<plugin>/<version>/`. Before it takes a newer Release, the CLI compares its `tables.json` with the ones it kept beside the Plugin's data; one that would break the stored data is held, with a line saying why, until the User forces it, which sets the old database aside and deletes nothing ([ADR 0040](../docs/adr/0040-a-version-carries-its-tables-and-a-forced-one-starts-afresh.md)).

Each Plugin is a Plugin Server started by a Runner, the User's pick of Process or Docker ([ADR 0021](../docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md)). Process runs `node <release>/server.mjs` on `127.0.0.1` and a free port. Docker runs `docker run --rm --init` in `node:24-alpine` as the User's uid and gid, with every capability dropped, no new privileges and a read-only root, the Release mounted read-only and the Plugin's data folder at `/data`. Both give it `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_COMPUTER`, `CONNECT_URL`, `CONNECT_TOKEN` and `CONNECT_CREDENTIAL`. The Host API, `SetStatus` and `Credential`, is answered once over HTTP, knowing each Plugin by its token.

The local server behind the tunnel answers only calls the Worker signed with the Computer Key in `ke-connect-forward`, the current Key or the one before it, for 60 seconds; anything else but `/health` gets 401. `/plugins/<plugin>/ui/*` is served from the Release, with byte ranges; `/plugins/<plugin>/rpc`, `/mcp` and `/files/*` stream to the Plugin Server with its `connect-token`. Everything of one Computer is in `~/.local/share/kestack/connect/<computer>/` ([ADR 0023](../docs/adr/0023-one-folder-per-computer.md)).

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect-dev dev:real
```

- `dev` runs the Cli on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools; the `heartbeat` Fake turns Plugins on and off, the `releases` Fake publishes new Releases, breaking ones too, the `store` Fake forces an update, and the `runner` Fake crashes Plugins or stops Docker.
- `pnpm -F connect-dev dev:real` runs this branch's Cloud and, once it answers, the Computer `dev` with every real Service against it. `pnpm -F @kestack/connect dev:real` runs only the Computer, against a Cloud already running.
- `dev:real` keeps the Computer's folder, and the cache, in `apps/connect/dev/.dev/`, or in `KE_CONNECT_DEV_HOME` when set, as `pnpm dev:pr` sets it to `.dev/pr<N>/`; never in the folders a Computer of the User's own uses.
- Both attach to the DevTools at `KE_DEVTOOLS`, `http://127.0.0.1:14400` unless set.

To run it as it ships:

```sh
pnpm -F @kestack/connect build
node apps/connect/cli/bin/ke-connect.mjs serve --cloud https://connect.kishore.app
node apps/connect/cli/bin/ke-connect.mjs list
node apps/connect/cli/bin/ke-connect.mjs stop
node apps/connect/cli/bin/ke-connect.mjs remove main
```

- `serve [name]` runs a Computer, `main` unless named; a second `serve` of the same name only says where the first runs.
- `remove <name>` stops it, removes it from Cloud, signs out, and deletes its files but keeps `plugins/`, its Plugins' data; `--delete-data` deletes the whole folder.
- A forced update sets the Plugin's `plugin.db` aside as `plugin.<previous release>.db` before the new Release first runs; nothing is deleted. The `update <plugin> --force` command that sets the flag comes next.
- `ke-connect` exits 75 when Cloud finds it older than its Minimum CLI. A Release whose Minimum CLI is newer than this CLI is not run: its Plugin is Failed, naming the CLI it needs.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-cli/tests/`), both Runners and the Host API for real (`src/services/runner/tests/`, Docker skipped when `docker info` fails), the signed local server against a real process (`src/services/server/tests/`), the Releases from a fake GitHub and a local folder (`src/services/releases/tests/`), and the Cli on its Fakes through DevTools (`src/tests/devtools.test.ts`).
