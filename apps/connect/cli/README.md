# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Plugins Cloud lists for it

## Big picture

The CLI, run as `ke-connect`, is four Kabuki Actors, Connect, Tunnel, Plugins and Plugin, over Services that each have a contract, a real Layer and a fake. The story, the tree of States and Messages, the Model and the words are in [CONTEXT.md](CONTEXT.md). Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md), whose Heartbeat contract the CLI calls and whose answer lists the Plugins this Computer runs, each at most once ([ADR 0037](../docs/adr/0037-a-plugin-runs-once-on-a-computer.md)).

Each Plugin is a Plugin Server started by a Runner, the User's pick of Process or Docker ([ADR 0021](../docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md)), on an address the CLI gives it in five variables ([ADR 0020](../docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md), [ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)). Process runs `node <version>/server.mjs` on `127.0.0.1` and a free port. Docker runs `docker run --rm --init` attached, in `node:24-alpine` as the User's uid and gid, with every capability dropped, no new privileges and a read-only root (only `/tmp`, a tmpfs, and the Plugin's data folder at `/data` are writable), the Version's folder mounted read-only at `/plugin`, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`; its container is named `ke-connect_<computer>_<plugin>`, and one left by a crash is removed first. With no `docker` or its daemon down, the Plugin is Failed with "Docker is not available". A Runner is one folder in `src/services/plugins/real/` and one entry in its registry, `runners.ts`.

The Host API, `SetStatus` and `Directory`, is answered once, over HTTP on one port, knowing each Plugin by the token it was started with; a token no running Plugin holds gets `UnknownToken`. It listens on `127.0.0.1`, which a container reaches as `host.docker.internal` under Docker Desktop and OrbStack. On Linux, where `host.docker.internal` is the bridge's gateway (`--add-host=host.docker.internal:host-gateway`), it listens on `0.0.0.0`, still behind the token. The tunnel's router passes `/rpc` to the Computer API (`@kestack/connect/computer`) and `/plugins/<plugin>/<sha256>/rpc` and `/mcp` to that Plugin's port, adding its `connect-token` header, for HTTP and WebSockets alike; another sha256 or a Plugin it does not run gets 404, and one still starting 503. All of these are behind the Key and answer CORS for the allowed origins ([ADR 0011](../docs/adr/0011-the-tunnel-serves-the-computer-api-and-each-plugin.md)). `/plugin-assets/<computer>/<plugin>/<file>` is not: a plain GET from any origin goes to that Plugin's `/assets/<file>`, whatever its Version; another Computer's id or a Plugin it does not run gets 404, and a WebSocket is refused ([ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)).

Everything of one Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`: `ke-connect.db`, its backups, `connect.log`, and `plugins/<plugin>/` with each Plugin's `data/` and `plugin.log`. Before it runs any Plugin, the CLI moves each old `plugins/<plugin>/default/` up into `plugins/<plugin>/` once, keeping anything already there and deleting nothing, and warns of any other old folder it leaves. Every Version a Plugin runs is kept once in `~/.cache/kestack/connect/packages/<hash>/`, shared by every Computer on the machine and pruned once unused for a day; cloudflared is in `downloads/` beside it. The control and Computer API sockets stay in a short runtime folder ([ADR 0023](../docs/adr/0023-one-folder-per-computer.md)).

A Plugin is built on [`@kestack/connect-plugin`](../plugin/README.md), which holds the Plugin Contract, the Host API, the Tunnel paths and the kit that serves a Plugin; how to write one is there. A Version is named by the sha256 of its `plugin.json` and the base URL of Cloud, and the CLI fetches it from `<url>/registry/packages/<hash>/<file>` with the kit's `@kestack/connect-plugin/packages`, checking every file with `@kestack/connect-protocol/package`. The Heartbeat it sends is [`@kestack/connect-protocol/heartbeat`](../protocol/README.md), shared with Cloud. The CLI imports those contracts, never the other way round.

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect-dev dev:real
```

- `dev` runs Connect on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools; the `cloud` Fake turns Plugins on and off, stops and starts them, and the `plugins` Fake crashes them or stops Docker.
- `pnpm -F connect-dev dev:real` runs this branch's Cloud and, once it answers, the Computer `dev` with every real Service against it. `pnpm -F @kestack/connect dev:real` runs only the Computer, against a Cloud already running.
- `dev:real` runs each official Plugin from its source in `apps/connect/plugins` (`KE_PLUGIN_SOURCES`). Under Process, a wrapper imports `<plugin>/src/server.ts`'s default export and calls `serve` under tsx. Under Docker, which cannot run tsx from this machine's `node_modules`, it runs the Plugin's `pnpm run build` and mounts the bundle.
- `dev:real` keeps the Computer's folder, and the cache, in `apps/connect/dev/.dev/`, or in `KE_CONNECT_DEV_HOME` when set, as `pnpm dev:pr` sets it to `.dev/pr<N>/`; never in the folders a Computer of the User's own uses.
- Both attach to the DevTools at `KE_DEVTOOLS`, `http://127.0.0.1:14400` unless set.

To run it as it ships:

```sh
pnpm -F @kestack/connect build
node apps/connect/cli/bin/ke-connect.mjs serve --cloud https://connect.kishore.app
node apps/connect/cli/bin/ke-connect.mjs list
node apps/connect/cli/bin/ke-connect.mjs stop
node apps/connect/cli/bin/ke-connect.mjs remove main
node apps/connect/cli/bin/ke-connect.mjs upload apps/connect/plugins/todos
node apps/connect/cli/bin/ke-connect.mjs yours
node apps/connect/cli/bin/ke-connect.mjs delete todos
```

- `serve [name]` runs a Computer, `main` unless named; a second `serve` of the same name only says where the first runs.
- `remove <name>` stops it, removes it from Cloud, signs out, and deletes its files but keeps `plugins/`, its Plugins' data; `--delete-data` deletes the whole folder.
- `upload <folder>` Uploads a Plugin built by `connect-plugin build`, its `dist/package` or that folder, as a Version of one of Yours, at most 10 MB; Cloud refuses one whose tables would break what an earlier Version stored, and `--force` takes it anyway, starting its tables afresh on every Computer, which each sets its database aside for. `yours` lists them, and `delete <plugin>` deletes one after asking, or at once with `--yes`. Each signs in as the Computer `--name` does, `main` unless given, or with a device code when it has no Sign-in, against its Cloud or `--cloud`.
- A fresh Version, one forced past Cloud's check, sets the Plugin's `plugin.db` aside as `plugin.<previous hash>.db` before it first runs on a Computer; its Assets stay and nothing is deleted.
- `ke-connect` exits 75 when Cloud finds it older than its Minimum CLI. A Version whose Minimum CLI is newer than this CLI is not run: its Plugin is Failed, naming the CLI it needs.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-connect/tests/`), both Runners for real (`src/services/plugins/tests/`, Docker skipped when `docker info` fails), real Plugin Servers from real Versions behind the real router and Host API (`src/tests/link.test.ts`), and, from `apps/connect`, the CLI end to end against a real Cloud (`tests/ke-connect.test.ts`).
