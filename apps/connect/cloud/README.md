# @kestack/connect-cloud

Connect Cloud on one Cloudflare Worker: the App, where a User reaches their Computers and their Plugins, and the Cloud API, where each Computer reports its Heartbeat and the App lists Computers and adds, stops, starts and deletes their Instances

## Big picture

Connect Cloud is the part of Connect that lives in the cloud. `ke-connect`
(in [`@kestack/connect`](../cli/README.md)) sends it a Report on every
Heartbeat, with each of its Instances' Status, and is answered with its
Instances, each at its Plugin's latest Release and that Release's
`minConnect`, and with every Computer of its User, each with its Instances,
what their Release Logs say they are about, and their Statuses, from which
`ke-connect` builds the Directory. The App, a Kabuki Start app on the Web
Platform served by the same Worker, lists a User's Computers, adds, stops,
starts and deletes Instances on each, shows each Instance's Status Page, and
draws each Plugin's own screens, which talk to each Instance directly over
its Computer's tunnel. Those screens are each Plugin's own pages under
`/plugins/<name>`, mounted from one list, `src/app/logic/shared/plugins.ts`,
and lent `PluginLinks` from the Device: the App names no Plugin anywhere
else ([ADR 0027](../docs/adr/0027-a-plugin-ui-is-pages-under-its-name.md)). Custom, beside the Plugins in the rail, lists every Custom Plugin each Computer reports over its Computer API, and draws one at `/custom/<computer>/<plugin>` in a Sandbox: its page from its Computer in a sandboxed iframe, served the Sandbox API and its calls relayed to its own Instance ([ADR 0032](../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)). It keeps what it shows on the device, in a
std-toolkit Replica per Account in IndexedDB: it paints that copy first,
then refreshes it from the Cloud API, and drops a Computer or an Instance
only when an answer no longer lists it. Signing an Account out deletes its
copy, its Plugins' data with it; switching to another Account keeps both. It is a PWA: its service worker keeps the App Shell and the build's
assets, so the App opens with no network and shows that copy, and it never
keeps an answer from `/rpc`, `/auth` or `/releases/`. Its design is in
[DESIGN.md](DESIGN.md). The words are in [CONTEXT.md](CONTEXT.md) and the
decisions in [../docs/adr/](../docs/adr/).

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
browser tab, nothing else running. It opens signed in as Ada Lovelace
(`you@kestack.test`) with two Computers: Ada-MacBook, and studio-mini, which
has no Docker, so its `todos/work` is Failed. Who is signed in is kept in
`localStorage` across reloads, so a reload paints from what the phone saved.
The DevTools button's World adds a Computer (**Add computer…**), switches
one off until the App sees it offline (**Switch off…**), takes the phone
offline (Network's **Set online…**), and makes Connect Cloud unreachable
while the phone stays online (Cloud's **Set down…**). Sign-in's **EndSignIn** ends the active Account's Sign-in, as one that expires does: the App shows Sign in at its next check, when the tab is shown again, offering the Accounts still signed in. Each new fake Computer gets a few
Instances: `todos/default`, `todos/work` on Docker, `bot/default`, and
`todos/old`, stopped, and runs the Custom Plugins in `../custom/`, which
`pnpm dev` builds first; **withoutDocker** leaves Docker off it. Each fake
Computer runs one real Plugin Server per Instance in the tab, through
`inTab` from `@kestack/connect/plugin/tab`, each over its own IndexedDB
database named by Computer, Plugin and Instance, and each given a Directory
built from that Computer's latest Heartbeat answer by the same
`directoryFrom` `ke-connect` uses.

`pnpm dev:real` runs the Worker on this machine under `alchemy dev`, at the
URL `portless get connect.kishore` prints for this branch, with a local D1
and the dev Auth at `auth.kishore.computer`, which must be running.
`pnpm -F connect-dev dev:real` starts it with a real `ke-connect` beside it.

### Test it

`pnpm test` runs Connect Cloud over an in-memory SQLite database, calling
it through real RPC clients as `ke-connect` and an App do, with
auth-toolkit's fake Guard saying who signed each call.

```ts
const driver = makeNodeSQLite({ path: ':memory:' });
await Effect.runPromise(
  SQLite.setup(cloudTable, { database: driver, mode: 'persistent' }),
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
      minConnect: '0.0.6',
      enabledByDefault: true,
      about: 'Writes code.',
      mcp: true,
    },
  },
  minConnect: '0.0.9',
});

const response = await answer(new Request('https://connect.test/auth'));
```

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/app` and `/releases/…` as one
  `(request) => Promise<Response>`.
- `catalog` is the Catalog, each Plugin at its latest Release with what its
  Release Log says it is about and whether it has an MCP; the Worker reads
  it from `CATALOG`, which the deploy builds.
- The table must be set up first; a Worker's is set up at deploy.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`,
its D1 database `connect-cloud-<stage>`, and an R2 bucket of Release
Files. The Catalog comes from every `../plugins/*/releases.json`, read
through the `ReleaseLog` Schema from `@kestack/connect/release-log`, each
Plugin at its latest Release; no Plugin's code is imported. The Minimum
Connect comes from `minConnect` in the connect package's `package.json`,
when it names one.
