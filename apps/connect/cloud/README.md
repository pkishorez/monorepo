# @kestack/connect-cloud

Cloud on one Cloudflare Worker: the Hub, where a User reaches their Computers and their Plugins, and the Cloud API, where each Computer sends its Heartbeat and the Hub lists Computers and turns their Plugins on and off, stops and starts them

## Big picture

Cloud is the part of Connect that lives in the cloud. The CLI (in
[`@kestack/connect`](../cli/README.md)) sends it a Heartbeat with each of
its Plugins' Status, and is answered with the Plugins its Computer runs,
each at most once and at its latest Version with the Minimum CLI it needs,
and with every Computer of its User, each with its Plugins, what their
Version Logs say they are about, and their Statuses, from which the CLI
builds the Directory. The Hub, a Kabuki Start app on the Web Platform
served by the same Worker, lists a User's Computers, turns Plugins on and
off on each, stops, starts and picks a Runner for each, and shows each
Plugin's Plugin UI in its tab. A Plugin UI is served on its own subdomain,
`[<stage>-]<plugin>-plugin.<zone>`, from its Version's `ui.mjs` and
`ui.css`, and asks the Cloud API where its Plugin runs; it imports React,
Kabuki, Effect and the rest of the shared modules from Cloud, so there is
one of each ([docs/shared-modules.md](docs/shared-modules.md)). The Hub
imports no Plugin's code
([ADR 0037](../docs/adr/0037-a-plugin-runs-once-on-a-computer.md),
[ADR 0039](../docs/adr/0039-a-plugin-ui-is-on-its-own-subdomain.md)).

The Hub keeps what it shows on the Device, in a std-toolkit Replica per
Account in IndexedDB: it paints that copy first, then refreshes it from the
Cloud API, and drops a Computer or a Plugin only when an answer no longer
lists it. Signing an Account out deletes its copy; switching to another
Account keeps both. It is a PWA: its service worker keeps the Hub's shell
and the build's assets, so the Hub opens with no network and shows that
copy, and it never keeps an answer from `/rpc`, `/auth` or `/registry/`.
Its design is in [DESIGN.md](DESIGN.md), what iOS asks of a Plugin UI in a
frame in [docs/plugin-frame.md](docs/plugin-frame.md). The words are in
[CONTEXT.md](CONTEXT.md) and the decisions in [../docs/adr/](../docs/adr/).

It keeps every Computer in one std-toolkit table on D1, checks each caller
with auth-toolkit, and serves every Official Plugin's Versions from R2,
each file checked by its sha256 with `@kestack/connect-protocol/package`.
The Heartbeat's contract lives in
[`@kestack/connect-protocol`](../protocol/README.md), which the CLI shares;
Cloud implements it and never imports the CLI.

The package has three subpaths: `./app` is the contract of the Hub's calls
on the Cloud API, `./server` is `serveOver` and `serve` for a host, and
`./client` is `CloudClient`, those calls as the Hub makes them. The
Worker's own `main`, `src/worker.ts`, sends `/rpc/*`, `/auth` and
`/registry/*` to the server, a Plugin UI's host to its page, and every
other path to the Hub.

## Usage

### Run it

`pnpm dev` is fake mode: the Hub in one browser tab over its Fakes,
nothing else running. The Device checks who is signed in on this browser,
then shows Sign in with Google, the Accounts still signed in here as cards
to continue as, or the Account: a tab per Plugin in use with its page in a
frame, and a Computers tab to turn Plugins on and off, stop and start
them, pick their Runner, and rename or remove a Computer. The DevTools button's World
drives the Fakes. `computers` connects and stops Computers, reports
Statuses, and makes Cloud slow or unreachable;
`pages` makes a Plugin UI's address slow or missing, and its Plugin UIs
are placeholders; `tabs` sets the tab an Account last left open. `accounts` is auth-toolkit's
Sign-in fake (**SignInAs**, **Cancel**, **EndSignIn**) with Connect's own
controls beside it: **SignInInAnotherTab**, **EndSignInOf**, **ShowTab**
and **SetAuthWorker**, which makes the sign-in service slow or unreachable.
`network`'s **SetOnline** takes the browser offline. Who is signed in here,
and who signed in last, are kept in IndexedDB across reloads, under
`connect-fake`, apart from the real Hub's `connect`. Every database the app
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

- An opening's steps are controls, run before the Hub starts, so its first
  check already sees them: here the Hub shows Ada's account, not yet
  verified, until the sign-in service answers.
- `keeping` checks the world beside the Device: the accounts whose data is
  still here, as the `databases` fake shows it. Grace's data stays while
  nothing is confirmed, and goes once the sign-in service answers.
- The `accounts` fake starts auth-toolkit's client when the Hub first asks
  who is signed in, and only once the sign-in service answers.

`pnpm dev:real` runs the Worker on this machine under `alchemy dev`, at the
URL `portless get connect.kishore` prints for this branch, with a local D1
and the dev Auth at `auth.kishore.computer`, which must be running.
`pnpm -F connect-dev dev:real` starts it with a real CLI beside it.

### Test it

`pnpm test` runs Cloud over an in-memory SQLite database, calling it
through real RPC clients as the CLI and the Hub do, with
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
  official: {
    code: {
      hash: 'a'.repeat(64),
      url: 'https://files.test/code',
      minCli: '0.0.6',
      enabledByDefault: true,
      about: 'Writes code.',
      mcp: true,
    },
  },
  minCli: '0.0.9',
});

const response = await answer(new Request('https://connect.test/auth'));
```

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/upload`, `/rpc/app`, `/rpc/reach`,
  each Official Version's files at `/registry/packages/<hash>/<file>`, and
  each of a User's own at `/own/<owner tag>/registry/packages/<hash>/<file>`,
  as one `(request) => Promise<Response>`.
- `packages` is the Versions' bucket; the Worker passes
  `fromR2(env.PLUGIN_PACKAGES)`. Its files are served to any origin and
  cached for good, and without a bucket they answer 404.
- `official` is every Official Plugin at its latest Version with what its
  Version Log says it is about and whether it has an MCP; the Worker reads
  it from `CATALOG`, which the deploy builds. Each User's Collection is
  these and the Plugins they Uploaded, kept in the table and the bucket,
  each of those by `<name>--<owner tag>` so it never shares data with an
  Official Plugin of the same name. An Upload whose tables would break what
  an earlier Version stored is refused unless forced, and a forced one is
  fresh.
- The table must be set up first; a Worker's is set up at deploy.

### Deploy it

`pnpm deploy` runs `alchemy.run.ts`: the Worker at `connect.kishore.app`,
its D1 database `connect-cloud-<stage>`, and the R2 bucket
`connect-packages-<stage>` of every Official Plugin's Versions; the bucket
keeps its old name so nothing stored in it is lost. The Official Plugins come from
every `../plugins/*/versions.json`, read through the `VersionLog` Schema
from `@kestack/connect-plugin/version-log`, each Plugin at its latest
Version; no Plugin's code is imported. Each Version's `url` is Cloud's own
origin, where the CLI reads `/registry/packages/<hash>/<file>`.

- The deploy publishes each Plugin's built Version, `dist/package/`, and
  refuses one whose `plugin.json` is not its latest Version; under
  `alchemy dev` it only warns.
- It then deletes every Official Version that is not a Plugin's latest or
  previous. The Plugins Users Uploaded, under `own/`, are never pruned.
- The Minimum CLI comes from `minCli` in the connect package's
  `package.json`, when it names one. One newer than that package's version
  fails a `prod` deploy; any other stage warns and answers every CLI until
  it is released.
