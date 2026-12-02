# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Instances Connect Cloud lists for it

## Big picture

`ke-connect` is three Kabuki Actors, Connect, Tunnel and Instance, over Services that each have a contract, a real Layer and a fake. The story, the tree of States and Messages, the Model and the words are in [CONTEXT.md](CONTEXT.md). Connect Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md), whose Heartbeat contract Connect calls and whose Answer lists the Instances this Computer runs ([ADR 0022](../docs/adr/0022-a-plugin-runs-as-named-instances.md)).

Each Instance is a Plugin Server started by a Runner, the User's pick of Process or Docker ([ADR 0021](../docs/adr/0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md)), on an address `ke-connect` gives it in five variables ([ADR 0020](../docs/adr/0020-a-plugin-is-a-server-on-the-address-it-is-given.md), [ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)). Process runs `node <release>.mjs` on `127.0.0.1` and a free port. Docker runs `docker run --rm --init` attached, in `node:24-alpine` as the User's uid and gid, with every capability dropped, no new privileges and a read-only root (only `/tmp`, a tmpfs, and the Instance's data folder at `/data` are writable), the Release mounted read-only, listening on `0.0.0.0:8080` inside and published only on `127.0.0.1`; its container is named `ke-connect_<computer>_<plugin>_<instance>`, and one left by a crash is removed first. With no `docker` or its daemon down, the Instance is Failed with "Docker is not available". A Runner is one folder in `src/services/plugins/real/` and one entry in its registry, `runners.ts`.

The Host API, `SetStatus` and `Directory`, is answered once, over HTTP on one port, knowing each Instance by the token it was started with; a token no running Instance holds gets `UnknownToken`. It listens on `127.0.0.1`, which a container reaches as `host.docker.internal` under Docker Desktop and OrbStack. On Linux, where `host.docker.internal` is the bridge's gateway (`--add-host=host.docker.internal:host-gateway`), it listens on `0.0.0.0`, still behind the token. The tunnel's router passes `/rpc` to the Computer API (`@kestack/connect/computer`) and `/plugins/<plugin>/<instance>/<sha256>/rpc` and `/mcp` to that Instance's port, adding its `connect-token` header, for HTTP and WebSockets alike; another sha256 or an Instance it does not run gets 404, and one still starting 503. Both are behind the Key ([ADR 0011](../docs/adr/0011-the-tunnel-serves-the-computer-api-and-each-plugin.md)). `/plugin-assets/<computer>/<plugin>/<instance>/<file>` is not: a plain GET from any origin goes to that Instance's `/assets/<file>`, whatever its Release; another Computer's id or an Instance it does not run gets 404, and a WebSocket is refused ([ADR 0025](../docs/adr/0025-a-plugin-serves-its-assets-folder-without-the-key.md)).

Everything of one Computer is in one folder, `~/.local/share/kestack/connect/<computer>/`: `ke-connect.db`, its backups, `connect.log`, `plugins/<plugin>/<instance>/` with each Instance's `data/` and `plugin.log`, and `custom/<name>/`, the User's own Custom Plugins. Releases are downloaded once into `~/.cache/kestack/connect/releases/<sha256>.mjs`, shared by every Computer on the machine; the control and Computer API sockets stay in a short runtime folder ([ADR 0023](../docs/adr/0023-one-folder-per-computer.md)).

Custom Plugins are the User's own, never in the Catalog: `ke-connect` reads `custom/` every three seconds and runs each folder there with a `manifest.json`, a `plugin.mjs` and a `ui.html` as the Instance `custom-<name>/default` on the Process Runner, keeping its Status out of every Report. The Computer API lists them with `Customs` and gives each page with `CustomPage`; the App draws that page in a Sandbox and relays its calls to the Instance ([ADR 0032](../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)).

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect-dev dev:real
```

- `dev` runs Connect on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools; the `cloud` Fake adds, stops and deletes Instances, the `plugins` Fake crashes them or stops Docker.
- `pnpm -F connect-dev dev:real` runs this branch's Connect Cloud and, once it answers, the Computer `dev` with every real Service against it. `pnpm -F @kestack/connect dev:real` runs only the Computer, against a Connect Cloud already running.
- `dev:real` runs each Plugin from its source in `apps/connect/plugins` (`KE_PLUGIN_SOURCES`). Under Process, a wrapper imports `<plugin>/src/server.ts`'s default export and calls `serve` under tsx. Under Docker, which cannot run tsx from this machine's `node_modules`, it runs the Plugin's `pnpm run build` and mounts the bundle.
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
- `remove <name>` stops it, removes it from Connect Cloud, signs out, and deletes its files but keeps `plugins/`, its Instances' data; `--delete-data` deletes the whole folder.
- `ke-connect` exits 75 when Connect Cloud finds it older than its Minimum Connect. A Release whose `minConnect` is newer than this `ke-connect` is not run: its Instances are Failed, naming the version they need.

### Write a Plugin

A Plugin is `src/plugin.ts`, its Contract, and `src/server.ts`, a default export of its Server. Trimmed from `src/tests/fixtures/echo.ts`, which the tests run as a real Plugin, under Process and in Docker.

```ts
import { Effect, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect/plugin';

export const Echo = RpcGroup.make(
  Rpc.make('remember', {
    payload: { text: Schema.String },
    success: Schema.Array(Schema.String),
  }),
);

export const EchoPlugin = Plugin.define({
  name: 'echo',
  about: 'Remembers notes in its data folder.',
  api: Echo,
});

export default Plugin.server(
  EchoPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('finding its notes');
    const table = yield* Plugin.table(notesTable);
    return {
      api: {
        remember: ({ text }) =>
          rememberIn(text).pipe(Effect.provideContext(table)),
      },
    };
  }),
);
```

- `serve` from `@kestack/connect/plugin/node` reads `PLUGIN_LISTEN`, `PLUGIN_DATA`, `PLUGIN_ASSETS`, `CONNECT_URL` and `CONNECT_TOKEN`, answers the API at `/rpc`, the MCP at `/mcp` and the files in `PLUGIN_DATA/assets` at `/assets` (typed by name, with byte ranges) to calls with its token, and tells the Host API it is ready, or failed and why.
- `Plugin.starting` shows the line it is on as its Status says Starting; `Plugin.cannotRun` makes it Failed with that reason; `Plugin.table` opens one of its Std Tables in `PLUGIN_DATA/plugin.db`; `Plugin.directory` streams the Directory; `Plugin.assets` gives the ref of a file in its assets folder, `ref('videos/a.mp4')`, and lists them all. A Plugin hands out refs, never URLs; a Plugin UI turns one into a URL with `resolveAsset(origins, ref)`, `origins` coming with its Instances.
- A Plugin's screens use `@kestack/connect/plugin/ui`: `PluginUi.make` is what its `ui` door exports, `PluginUi.instances` and `readInstances` read every Computer of the Account and its Instances, `PluginUi.rpc(contract).at(instance)` is a typed client for one of them or `null`, `PluginUi.gate` keeps a Replica in step with it, `PluginUi.route` builds a Route to its own pages, and `PluginUi.home` and `PluginUi.status` are the two moves the App lends it. `@kestack/connect/plugin/testing` mounts it as the App does, for a test ([ADR 0027](../docs/adr/0027-a-plugin-ui-is-pages-under-its-name.md)).
- `@kestack/connect/host` holds the Host API contract, for a test that plays `ke-connect`.

### Write a Custom Plugin's page

A Custom Plugin's server is written as above. Its page is any web page built into one `ui.html`; it reaches its server and the App through `@kestack/connect/plugin/sandbox`, or, from React, `@kestack/connect/plugin/sandbox/react`. Lifted from `apps/connect/custom/notes/src/ui/`.

```tsx
import { makeSandbox } from '@kestack/connect/plugin/sandbox/react';
import { NotesApi } from '../plugin.ts';

export const { SandboxRoot, useSandbox, useLive } = makeSandbox(NotesApi);

export function App() {
  const { api, host, state, navigate, run } = useSandbox();
  const notes = useLive((api) => api.Watch(), []);
  const remove = async (id: string) => {
    const sure = await run(
      host.Confirm({
        title: 'Delete it?',
        body: 'For every device.',
        confirm: 'Delete',
        destructive: true,
      }),
    );
    if (sure) await run(api.Remove({ id }));
  };
  return state.path === '/' ? (
    <List notes={notes.value} onOpen={(id) => navigate(`/n/${id}`)} />
  ) : null;
}
```

- `connect(group)` finds the token the App put in the page, says hello to its parent and gets two ports: `host`, a client of the Sandbox API (`Watch`, `Navigate`, `Toast`, `Confirm`, `Copy`, `Open`), and `api`, a client of its own Plugin API, relayed by the App to its server.
- `makeSandbox` wraps that for React: `SandboxRoot` connects and follows the App's theme, `useSandbox` gives the clients, the page's `state` (its path, the theme, its Computer) and `navigate`, and `useLive` follows one of its streams.
- `@kestack/connect/plugin/custom` holds the Sandbox API and what the App needs to draw a page: `sandboxDocument`, which puts the token and the Content Security Policy before it, and `SANDBOX`, the iframe's `sandbox` flags.
- `customPack(root)` from `apps/connect/dev/scripts/custom-pack.ts` builds `dist/` into the three files, and `pnpm -F connect-dev install:custom <name>` puts them in a Computer's `custom/` folder.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-connect/tests/`), both Runners for real (`src/services/plugins/tests/`, Docker skipped when `docker info` fails), real Plugin Servers behind the real router and Host API (`src/tests/link.test.ts`), and, from `apps/connect`, `ke-connect` end to end against a real Connect Cloud (`tests/ke-connect.test.ts`).
