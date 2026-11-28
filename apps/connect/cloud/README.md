# @kestack/connect-cloud

Connect Cloud on one Cloudflare Worker: the App, where a User reaches their Computers and their Plugins, and the Cloud API, where each Computer reports its Heartbeat and the App lists Computers and turns Plugins on or off

## Big picture

Connect Cloud is the part of Connect that lives in the cloud. `ke-connect`
(in [`@kestack/connect`](../ke-connect/README.md)) sends it a Report on every
Heartbeat, with each of its Plugins' Status, and is answered with its
Enabled Plugins and every Computer of its User, each with its Enabled
Plugins, their Plugin Contracts' about and MCP, and their Statuses, from
which `ke-connect` builds the Directory. The App, a Kabuki Start app on the Web Platform served by
the same Worker, lists a User's Computers, turns Plugins on or off for each,
shows each Plugin's Status Page, and draws each Plugin's own screens, which
talk to the Computer directly over its tunnel. The words are in
[CONTEXT.md](CONTEXT.md) and the decisions in [../docs/adr/](../docs/adr/).

It keeps every Computer in one std-toolkit table on D1, checks each caller
with auth-toolkit, and serves Release Files from R2. The Heartbeat's
contract is `ke-connect`'s (`@kestack/connect/heartbeat`), since it is the
protocol a Computer speaks; Connect Cloud implements it.

The package has three subpaths: `./app` is the App API's contract,
`./server` is `serveOver` and `serve` for a host, and `./client` is
`CloudClient`, the App API as an App calls it. The Worker's own `main`,
`src/worker.ts`, sends `/rpc/*`, `/auth` and `/releases/*` to the server and
every other path to the App.

## Usage

### Run it

`pnpm dev` is fake mode: the App, the Cloud API and every Computer in one
browser tab, nothing else running. Open the DevTools button, run Sign in's
**Sign in as…**, then Computers' **Add computer…**; each fake Computer runs
its Enabled Plugins' real servers in the tab, over IndexedDB, each given
a Directory built from that Computer's latest Heartbeat answer by the same
`directoryFrom` `ke-connect` uses, so it is the one real mode would hand them.

`pnpm dev:real` runs the Worker on this machine under `alchemy dev`, at the
URL `portless get connect.kishore` prints for this branch, with a local D1
and the dev Auth at `auth.kishore.computer`, which must be running.
`pnpm -F connect dev:real` starts it with a real `ke-connect` beside it.

### Test it

`pnpm test` runs Connect Cloud over an in-memory SQLite database, calling
it through real RPC clients as `ke-connect` and an App do, with
auth-toolkit's fake Guard saying who signed each call.

```ts
const driver = makeNodeSQLite({ path: ':memory:' });
await Effect.runPromise(
  SQLite.setup(connectionsTable, { database: driver, mode: 'persistent' }),
);

const answer = serveOver({
  guard: fakeGuard.rpc({ as: principal }),
  authInfo: { url: 'https://auth.test' },
  origins: ['https://*.test'],
  driver,
  catalog: {
    code: {
      hash: 'a'.repeat(64),
      url: 'https://files.test/code',
      enabledByDefault: true,
    },
  },
  contracts: [{ name: 'code', about: 'Writes code.', mcp: true }],
  minConnect: '0.0.9',
});

const response = await answer(new Request('https://connect.test/auth'));
```

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/app` and `/releases/…` as one
  `(request) => Promise<Response>`.
- `contracts` are the Plugin Contracts the Heartbeat answer reads each
  Plugin's about and MCP from; the Worker passes every built-in Plugin's.
  A Plugin with none is about nothing and has no MCP.
- The table must be set up first; a Worker's is set up at deploy.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`,
its D1 database `connect-cloud-<stage>`, and an R2 bucket of Release
Files. The Catalog comes from every `../plugins/*/releases.json`, and the
Minimum Connect from `minConnect` in the connect package's `package.json`,
when it names one.
