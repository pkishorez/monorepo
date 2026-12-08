# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Instances Connect Cloud lists for it and the Local Plugins in its own registry

## Big picture

`ke-connect` is four Kabuki Actors, Connect, Tunnel, Plugins and Instance, over Services that each have a contract, a real Layer and a fake. The story, the tree of States and Messages, the Model and the words are in [CONTEXT.md](CONTEXT.md). Connect Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md), whose Heartbeat contract Connect calls and whose Answer lists the Instances this Computer runs ([ADR 0022](../docs/adr/0022-a-plugin-runs-as-named-instances.md)).

Each Instance is a Plugin Server started by a Runner, the User's pick of Process or Docker ([ADR 0021](../docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md)), on an address `ke-connect` gives it in five variables ([ADR 0020](../docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md), [ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)). Process runs `node <package>/server.mjs` on `127.0.0.1` and a free port. Docker runs `docker run --rm --init` attached, in `node:24-alpine` as the User's uid and gid, with every capability dropped, no new privileges and a read-only root (only `/tmp`, a tmpfs, and the Instance's data folder at `/data` are writable), the Package's folder mounted read-only at `/plugin`, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`; its container is named `ke-connect_<computer>_<plugin>_<instance>`, and one left by a crash is removed first. With no `docker` or its daemon down, the Instance is Failed with "Docker is not available". A Runner is one folder in `src/services/plugins/real/` and one entry in its registry, `runners.ts`.

The Host API, `SetStatus` and `Directory`, is answered once, over HTTP on one port, knowing each Instance by the token it was started with; a token no running Instance holds gets `UnknownToken`. It listens on `127.0.0.1`, which a container reaches as `host.docker.internal` under Docker Desktop and OrbStack. On Linux, where `host.docker.internal` is the bridge's gateway (`--add-host=host.docker.internal:host-gateway`), it listens on `0.0.0.0`, still behind the token. The tunnel's router passes `/rpc` to the Computer API (`@kestack/connect/computer`) and `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp` to that Instance's port, adding its `connect-token` header, for HTTP and WebSockets alike; another sha256 or an Instance it does not run gets 404, and one still starting 503. It passes `/registry/rpc` and `/registry/packages/<hash>/<file>` to the Computer API's socket too, where the Computer registry answers them. All of these are behind the Key and answer CORS for the allowed origins ([ADR 0011](../docs/adr/0011-the-tunnel-serves-the-computer-api-and-each-plugin.md)). `/plugin-assets/<computer>/<plugin>/<instance>/<file>` is not: a plain GET from any origin goes to that Instance's `/assets/<file>`, whatever its Release; another Computer's id or an Instance it does not run gets 404, and a WebSocket is refused ([ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)).

Everything of one Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`: `ke-connect.db`, its backups, `connect.log`, `plugins/<plugin>/<instance>/` with each Instance's `data/` and `plugin.log`, and `registry/<name>/`, the Computer registry of its Local Plugins. Every Package an Instance runs is kept once in `~/.cache/kestack/connect/packages/<hash>/`, shared by every Computer on the machine and pruned once unused for a day; cloudflared is in `downloads/` beside it. The control and Computer API sockets stay in a short runtime folder ([ADR 0023](../docs/adr/0023-one-folder-per-computer.md)).

A Plugin is built on [`@kestack/connect-plugin`](../plugin/README.md), which holds the Plugin Contract, the Host API, the Link paths and the kit that serves a Plugin; how to write one is there. Where its Package comes from is [`@kestack/connect-registry`](../registry/README.md): an official Release names its Package by the sha256 of its `plugin.json` and the base URL of Connect Cloud's registry, and `ke-connect` fetches it from `<url>/registry/packages/<hash>/<file>`, checking every file. `ke-connect` imports those contracts, never the other way round.

Local Plugins are the User's own, never in the Catalog: each Package in `registry/` runs as `<name>/default` on the Process Runner, from a snapshot in the cache, and starts again within three seconds of its folder changing. A name an official Plugin has is skipped. Its Status is in `Statuses` like any Instance's and in no Report. The App lists them with the Registry API at `/registry/rpc`, fetches each one's page from `/registry/packages/<sha256>/` by its hash, and draws it in a Sandbox unless the User trusts the Plugin; the Computer API's `AddPlugin` and `RemovePlugin` add and remove one over the tunnel as `plugin add` and `plugin remove` do here ([ADR 0033](../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md), [ADR 0032](../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)).

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect-dev dev:real
```

- `dev` runs Connect on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools; the `cloud` Fake adds, stops and deletes Instances, the `plugins` Fake crashes them or stops Docker, and the `registry` Fake adds and removes Local Plugins.
- `pnpm -F connect-dev dev:real` runs this branch's Connect Cloud and, once it answers, the Computer `dev` with every real Service against it. `pnpm -F @kestack/connect dev:real` runs only the Computer, against a Connect Cloud already running.
- `pnpm -F connect-dev dev:real` first builds `notes`, `habits` and `board` and adds them to its Computer as Local Plugins (`pnpm -F connect-dev plugin:add <name|all> [computer]` does one).
- `dev:real` runs each official Plugin from its source in `apps/connect/plugins` (`KE_PLUGIN_SOURCES`); a Local Plugin always runs its Package. Under Process, a wrapper imports `<plugin>/src/server.ts`'s default export and calls `serve` under tsx. Under Docker, which cannot run tsx from this machine's `node_modules`, it runs the Plugin's `pnpm run build` and mounts the bundle.
- `dev:real` keeps the Computer's folder, and the cache, in `apps/connect/dev/.dev/`, or in `KE_CONNECT_DEV_HOME` when set, as `pnpm dev:pr` sets it to `.dev/pr<N>/`; never in the folders a Computer of the User's own uses.
- Both attach to the DevTools at `KE_DEVTOOLS`, `http://127.0.0.1:14400` unless set.

To run it as it ships:

```sh
pnpm -F @kestack/connect build
node apps/connect/cli/bin/ke-connect.mjs serve --cloud https://connect.kishore.app
node apps/connect/cli/bin/ke-connect.mjs list
node apps/connect/cli/bin/ke-connect.mjs stop
node apps/connect/cli/bin/ke-connect.mjs remove main
node apps/connect/cli/bin/ke-connect.mjs plugin add apps/connect/plugins/notes
node apps/connect/cli/bin/ke-connect.mjs plugin list
node apps/connect/cli/bin/ke-connect.mjs plugin remove notes
```

- `serve [name]` runs a Computer, `main` unless named; a second `serve` of the same name only says where the first runs.
- `remove <name>` stops it, removes it from Connect Cloud, signs out, and deletes its files but keeps `plugins/`, its Instances' data; `--delete-data` deletes the whole folder.
- `plugin add <path|url> [name]` adds a built Package, a Plugin's folder holding `dist/package`, or the URL of a `plugin.json` to the Computer's registry, checking every file, and refuses an official Plugin's name; `plugin remove <plugin> [name]` takes it out, keeping its data; `plugin list [name]` lists them. Each works on the folder, whether or not the Computer runs.
- `ke-connect` exits 75 when Connect Cloud finds it older than its Minimum Connect. A Release whose `minConnect` is newer than this `ke-connect` is not run: its Instances are Failed, naming the version they need.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-connect/tests/`), both Runners for real (`src/services/plugins/tests/`, Docker skipped when `docker info` fails), real Plugin Servers from real Packages behind the real router, Host API and Computer registry (`src/tests/link.test.ts`), and, from `apps/connect`, `ke-connect` end to end against a real Connect Cloud (`tests/ke-connect.test.ts`).
