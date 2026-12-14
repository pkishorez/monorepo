# @kestack/connect-cloud

Connect's one Cloudflare Worker: the Hub's API and the Heartbeat on connect.<zone>, MCP, and every Plugin's door on <plugin>-plugin.<zone>, which forwards each call, signed, through the Tunnel of the User's Computer

## Big picture

Cloud is the part of Connect that lives in the cloud: one Worker, `src/`,
the only box that knows each Computer's Tunnel
([ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)). The CLI
([`@kestack/connect`](../cli/README.md)) sends it a Heartbeat with its
Tunnel URL, Key, its kind, and each Plugin's Status, Version, title and
reach, and is answered with the Plugins it runs, each with its Source and a
Credential. The Hub, [`@kestack/connect-hub`](../hub/README.md), calls it
from the browser; [`@kestack/connect-deploy`](../deploy/README.md) puts the
two in one Worker and deploys it.

Every Plugin has a door, `<plugin>-plugin[-<stage>].<zone>`, served by the
same Worker. It serves the Plugin's shell, its UI from the online Computer
with the newest Version, `/connect/computers` (the account and its
Computers, and `ui`, the Version it serves the UI of; the older
`/computers` stays for published Plugins), the Tidy page at
`/connect/tidy`, an App manifest at `/connect/manifest.webmanifest` with
icons it draws itself from the Plugin's name, and `/c/<computer>/<rest>`, which it
signs with that Computer's Key and streams through its Tunnel, only for the
signed-in User, from the Plugin's own origin, to a Computer of theirs with
the Plugin on. Cloud keeps no Plugin files and imports no Plugin's code.
The door also signs File links for the phone's downloader, at
`POST /connect/link` and `GET|HEAD /connect/file/<token>`.

The Worker has three parts: `api/` (the Hub's calls at `/rpc/app` and the
Heartbeat at `/rpc/heartbeat`), `door/`, and `db/`, a std-toolkit table on
D1 of Computers and each User's Plugin list. The contracts live in
[`@kestack/connect-protocol`](../protocol/README.md), which the CLI shares.
On a deployed stage the Worker asks the Auth Worker who is calling over a
service binding. Words are in [CONTEXT.md](CONTEXT.md), decisions in
[../docs/adr/](../docs/adr/).

The package has two subpaths: `./server` is `serveOver` and `serve` for a
host, and `./testing` is the in-memory world its tests run Cloud in, for
another package's tests.

## Usage

### Test it

`pnpm test` runs Cloud over an in-memory SQLite database, through real RPC
clients as the CLI and the Hub call it, with auth-toolkit's fake Guard for
the RPCs, a cookie lookup for the door, and a fake Tunnel that records
every forward.

```ts
const serve = serveOver({
  guard: fakeGuard.rpc({ as: user?.principal ?? null }),
  whoIs: async (request) =>
    known.get(request.headers.get('cookie') ?? '') ?? null,
  authInfo: { url: 'https://auth.test' },
  origins: ORIGINS,
  driver,
  stage: options.stage ?? null,
  fetch: tunnel,
  now: () => now,
  minCli: MIN_CLI,
});
```

- `serveOver` answers `/auth`, `/rpc/heartbeat`, `/rpc/app` and every
  Plugin door as one `(request, hub?) => Promise<Response>`.
- A new User's Plugin list is empty; `signInWithTodos` adds todos first.
- `fetch` reaches the Tunnels. The door tests check each forward with
  `verifyForward`, and that no cookie goes or comes back.
- The table must be set up first; a Worker's is set up at deploy.

### Run it

Cloud does not run alone: `pnpm -F @kestack/connect-deploy dev:real` runs
it with the Hub in front, as it is deployed. See
[`@kestack/connect-deploy`](../deploy/README.md).
