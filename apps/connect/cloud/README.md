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
its Computer's tunnel. One leaf, PluginHost at `/plugins/<name>`, draws every
Plugin's page: an official Plugin's `ui.mjs`, fetched from this Worker's
Cloud registry by its Release's sha256, in the App's own page over every
Computer; a Computer's own Plugin, listed in the rail from that Computer's
registry at `/plugins/<name>?on=<computer>`, in a sandboxed iframe, or in the
App's own page once the User trusts it. The page's path inside the Plugin is
`?at=`. A page in the App's own page imports React, Kabuki, Effect and the
rest of the shared modules from the App itself, so there is one of each
([docs/shared-modules.md](docs/shared-modules.md)), and brings its own
`ui.css`. An official page is handed `PluginLinks`, every Computer with the
Plugin's Instances, and the Account's `Store`; a Local Plugin's only its own
Instance. The App imports no Plugin's code: it knows the official Plugins by
name, title and icon alone, in `src/app/logic/shared/plugins.ts`, and its
Kabuki tree ends at PluginHost
([ADR 0033](../docs/adr/0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md),
[ADR 0032](../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md)). It keeps what it shows on the device, in a
std-toolkit Replica per Account in IndexedDB: it paints that copy first,
then refreshes it from the Cloud API, and drops a Computer or an Instance
only when an answer no longer lists it. Signing an Account out deletes its
copy, its Plugins' data with it; switching to another Account keeps both. It is a PWA: its service worker keeps the App Shell and the build's
assets, so the App opens with no network and shows that copy, and it never
keeps an answer from `/rpc`, `/auth` or `/registry/`. Its design is in
[DESIGN.md](DESIGN.md). The words are in [CONTEXT.md](CONTEXT.md) and the
decisions in [../docs/adr/](../docs/adr/).

It keeps every Computer in one std-toolkit table on D1, checks each caller
with auth-toolkit, and serves the Cloud registry, every official Plugin's
Package, from R2 with
[`@kestack/connect-registry`](../registry/README.md). The Heartbeat's
contract is `ke-connect`'s (`@kestack/connect/heartbeat`), since it is the
protocol a Computer speaks; Connect Cloud implements it.

The package has three subpaths: `./app` is the App API's contract,
`./server` is `serveOver` and `serve` for a host, and `./client` is
`CloudClient`, the App API as an App calls it. The Worker's own `main`,
`src/worker.ts`, sends `/rpc/*`, `/auth` and `/registry/*` to the server and
every other path to the App.

## Usage

### Run it

`pnpm dev` is fake mode: the App in one browser tab over its Fakes,
nothing else running. The Device checks who is signed in on this browser,
then shows Sign in with Google, the Accounts still signed in here as cards
to continue as, or the Account: a tab per Plugin in use with its page in a
frame, and a Computers tab to enable, add, stop, start and delete
Instances, and to rename or remove a Computer. The DevTools button's World
drives the Fakes. `computers` connects and stops Computers, adds Local
Plugins, reports Statuses, and makes Connect Cloud slow or unreachable;
`pages` makes a Plugin page's address slow or missing, and its pages are
placeholders; `tabs` sets the tab an Account last left open. `accounts` is auth-toolkit's
Sign-in fake (**SignInAs**, **Cancel**, **EndSignIn**) with Connect's own
controls beside it: **SignInInAnotherTab**, **EndSignInOf**, **ShowTab**
and **SetAuthWorker**, which makes the sign-in service slow or unreachable.
`network`'s **SetOnline** takes the browser offline. Who is signed in here,
and who signed in last, are kept in IndexedDB across reloads, under
`connect-fake`, apart from the real app's `connect`. Every database the app
keeps is listed once, on the `Databases` Service, and the Device deletes
every account's databases once that account is no longer signed in here.
`databases`' **LeaveData** leaves an account's data behind, as if it had
signed in here before.

Every moment of the Device worth seeing is a Story, in
`src/actor-device/stories/index.ts`, from the ways Connect is opened.
DevTools' Stories panel plays one with a click, an agent plays one with
`kabuki_play`, and `pnpm test` plays them all. Each play builds the fake
world anew, so nothing a reload kept comes back.

```ts
story('Opens Connect already signed in while the sign-in service is slow, with data Grace left here', {
  steps: [inAnotherTab(ada), leaveData(grace), authWorker('slow')],
  expect: keeping([grace], signedIn(ada, [], { verified: false })),
  next: [
    story('the sign-in service answers', {
      steps: [authWorker('answering')],
      expect: keeping([], signedIn(ada)),
    }),
  ],
}),
```

- An opening's steps are controls, run before the App starts, so its first
  check already sees them: here the App shows Ada's account, not yet
  verified, until the sign-in service answers.
- `keeping` checks the world beside the Device: the accounts whose data is
  still here, as the `databases` fake shows it. Grace's data stays while
  nothing is confirmed, and goes once the sign-in service answers.
- The `accounts` fake starts auth-toolkit's client when the App first asks
  who is signed in, and only once the sign-in service answers.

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
  SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).setup,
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

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/app`, and the Cloud
  registry at `/registry/rpc` and `/registry/packages/<hash>/<file>`, as one
  `(request) => Promise<Response>`.
- `packages` is the registry's bucket; the Worker passes
  `fromR2(env.PLUGIN_PACKAGES)`. Its files are served to any origin and
  cached for good, and without a bucket the registry answers 404.
- `catalog` is the Catalog, each Plugin at its latest Release with what its
  Release Log says it is about and whether it has an MCP; the Worker reads
  it from `CATALOG`, which the deploy builds.
- The table must be set up first; a Worker's is set up at deploy.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`,
its D1 database `connect-cloud-<stage>`, and the R2 bucket
`connect-packages-<stage>` of the Cloud registry. The Catalog comes from
every `../plugins/*/releases.json`, read through the `ReleaseLog` Schema
from `@kestack/connect-plugin/release-log`, each Plugin at its latest
Release; no Plugin's code is imported. Each Release's `url` is Connect
Cloud's own origin, where `ke-connect` reads
`/registry/packages/<hash>/<file>`.

- The deploy publishes each Plugin's built Package, `dist/package/`, and
  refuses one whose `plugin.json` is not its latest Release; under
  `alchemy dev` it only warns.
- It then writes the registry's `index.json` and deletes every Package
  that is not a Plugin's latest or previous Release.
- The Minimum Connect comes from `minConnect` in the connect package's
  `package.json`, when it names one. One newer than that package's version
  fails a `prod` deploy; any other stage warns and answers every
  `ke-connect` until it is released.
