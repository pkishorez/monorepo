# @kestack/connect

Connects a computer to the cloud so its User reaches it from anywhere: ke-connect signs in, opens a Cloudflare tunnel, reports its Heartbeat and runs the Plugins Connect Cloud enables

## Big picture

Connect v2 is `ke-connect` rewritten as three Kabuki Actors, Connect, Tunnel and Plugin, over Services that each have a contract and a real Layer. The story, the tree of States and Messages, and the words are in [CONTEXT.md](CONTEXT.md). Connect Cloud is its own package, [`@kestack/connect-cloud`](../cloud/README.md), whose Heartbeat contract Connect calls.

Its tunnel answers two kinds of path, both behind the Key ([ADR 0011](../docs/adr/0011-the-tunnel-serves-the-computer-api-and-each-plugin.md)): `/rpc` is the Computer API, `ke-connect`'s own (`@kestack/connect/computer`: Report Now, every Plugin's Status as it changes, one Plugin's log, Restart), and `/plugins/<name>/<sha256>/rpc` and `/mcp` pass to that Plugin Server. Only `ke-connect` decides what runs, from the Heartbeat; it knows nothing of a Plugin's data ([ADR 0012](../docs/adr/0012-each-plugin-keeps-its-own-data-ke-connect-only-brokers.md)). A Plugin that says it cannot run, or whose process ends, is Failed until the User restarts it ([ADR 0015](../docs/adr/0015-a-stopped-plugin-waits-for-the-user.md)). The paths and close codes are `@kestack/connect/link`, for an App that dials a Computer.

A Plugin Server learns anything outside itself only through the Host API ([ADR 0019](../docs/adr/0019-a-plugin-asks-ke-connect-through-the-host-api.md)): an Effect RPC each `Plugin` child serves on that Plugin's own socket, `<name>.host` beside its plugin socket, while it runs. It answers `Self` and a stream of the `Directory`: every Computer of the User from the last Heartbeat answer, this one first with its own live Address, each Plugin with its Status and the URLs of its API and MCP. A new Directory goes out only when something in it changes beyond Last Seen. When Connect Cloud has not answered for 45 seconds, every other Computer is marked not reachable until it answers again. After the Key rotates, the tunnel still takes the one before it for two minutes, so a call made with a Directory from before the rotation still gets through.

A Plugin is written with the kit in three doors: `@kestack/connect/plugin` (its Contract and Server, browser-safe), `@kestack/connect/plugin/node` (`serve`, as a Release runs it) and `@kestack/connect/plugin/tab` (`inTab`, as fake mode runs it). In `dev:real`, `KE_PLUGIN_SOURCES` points at `apps/connect/plugins`, and a Plugin found there runs from its `src/server/main.ts`, with no download.

Everything a Connection keeps is in its data folder, `kestack/connect/connections/<name>/`: `ke-connect.db` (the Connection and its Sign-in), its backups, and each Plugin's own data, which Connect never deletes unless asked. Downloads, cloudflared among them, are kept once per computer in the shared cache.

## Usage

### Run it

```sh
pnpm -F @kestack/connect dev
pnpm -F connect dev:real
```

- `dev` runs Connect on a fake world of every Service: no network, no sign-in. Pick `ke-connect-fakes` in DevTools.
- `pnpm -F connect dev:real` runs this branch's Connect Cloud and, once it answers, the Connection `dev` with every real Service against it. Pick `ke-connect-dev` in DevTools. `pnpm -F @kestack/connect dev:real` runs only the Connection, against a Connect Cloud already running.
- `dev:real` keeps the Connection's data in `apps/connect/.dev/`, or in `KE_CONNECT_DEV_HOME` when set, as `pnpm dev:pr` sets it to `.dev/pr<N>/`; never in the folders a Computer of the User's own uses.
- Both attach to the DevTools at `KE_DEVTOOLS`, `http://127.0.0.1:14400` unless set.

To run it as it ships:

```sh
pnpm -F @kestack/connect build
node apps/connect/ke-connect/bin/ke-connect.mjs serve --cloud https://connect.kishore.app
node apps/connect/ke-connect/bin/ke-connect.mjs list
node apps/connect/ke-connect/bin/ke-connect.mjs stop
node apps/connect/ke-connect/bin/ke-connect.mjs remove main
```

- `serve [name]` runs a Connection, `main` unless named; a second `serve` of the same name only says where the first runs.
- `remove <name>` stops it, removes it from Connect Cloud, signs out, and deletes its files but keeps its Plugins' data; `--delete-data` deletes that too.
- `ke-connect` exits 75 when Connect Cloud finds it older than its Minimum Connect.

### Write a Plugin

A Plugin's Contract names its API; its Server gives the services the API and the MCP share, and one thin door each over them ([ADR 0016](../docs/adr/0016-a-plugins-api-and-mcp-are-two-doors-over-its-services.md)). Trimmed from `src/tests/fixtures/echo.ts`, which the tests run as a real Plugin.

```ts
import { Context, Effect, Layer, Schema } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin, PluginHost } from '@kestack/connect/plugin';
import { serve } from '@kestack/connect/plugin/node';

export const Echo = RpcGroup.make(
  Rpc.make('remember', {
    payload: { text: Schema.String },
    success: Schema.Array(Schema.String),
  }),
);

export const EchoPlugin = Plugin.contract({
  name: 'echo',
  about: 'Remembers notes in its data folder.',
  api: Echo,
  mcp: true,
  ui: false,
});

const notesLayer = Layer.effect(
  Notes,
  Effect.gen(function* () {
    yield* Plugin.step('finding its notes');
    const { folders } = yield* PluginHost;
    if (folders === null) return yield* Plugin.cannotRun('no data folder');
    return Notes.of({ remember: (text) => keepIn(folders.data, text) });
  }),
);

serve(
  Plugin.server(EchoPlugin, {
    services: notesLayer,
    api: Echo.toLayer({
      remember: ({ text }) => Effect.flatMap(Notes, (n) => n.remember(text)),
    }),
    mcp: McpServer.toolkit(EchoTools).pipe(Layer.provide(toolHandlers)),
  }),
);
```

- `serve` reads the socket, folders and Host socket `ke-connect` started it with, builds the services once, and answers the API at `/rpc` over WebSocket (JSON) and HTTP (NDJSON) and the MCP at `/mcp`. Then it tells `ke-connect` it is ready.
- `Plugin.step` shows the step it is on as its Status says Starting; `Plugin.cannotRun` makes it Failed with that reason; `Plugin.table` opens one of its Std Tables in its own `plugin.db` (IndexedDB under `inTab`).
- `Plugin.self` is this Computer and this Plugin; `Plugin.directory` streams the Directory, the current one first and again on every change. Both ask the Host API over the unix socket in `KE_HOST_SOCKET`, and try again while `ke-connect` starts it, or starts it again with a restarted Plugin. A `ke-connect` older than the Host API sets no `KE_HOST_SOCKET`: the Plugin still runs, and only `Plugin.self` and `Plugin.directory` fail. To call another Plugin, use a `rpcUrl` or `mcpUrl` from the Directory with that Computer's `key` in the `ke-connect-key` header. Under `inTab`, `options.host` gives both; `listen`, as a test calls it, takes the Host socket last.
- It stops on SIGTERM, or when `ke-connect` goes away.

### Test it

`pnpm test` runs the Actors against a fake world of every Service (`src/actor-connect/tests/`), real Plugin processes behind the real Server (`src/tests/link.test.ts`), and `ke-connect` end to end (`src/tests/ke-connect.test.ts`): separate processes, a Connect Cloud v2 in the test process, an Auth Worker that approves every device code, and a fake cloudflared.
