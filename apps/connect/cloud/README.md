# @kestack/connect-cloud

Connect's one Cloudflare Worker, on the Hub's one origin: the Hub's API, the Heartbeat, the Live line, MCP, and every Plugin's calls, Bundle and file links under /p/<plugin>/, each forwarded, signed, through the Tunnel of the User's Computer

## Big picture

Cloud is the part of Connect that lives in the cloud: one Worker, `src/`,
the only box that knows each Computer's Tunnel
([ADR 0041](../docs/adr/0041-three-boxes-three-lines-always-through-the-worker.md)).
The CLI ([`@kestack/connect`](../cli/README.md)) sends it a Heartbeat with
its Tunnel URL, Key, its kind, and each Plugin's Status, Version, title and
reach, and is answered with the Plugins it runs, each with its Source and a
Credential. The Hub, [`@kestack/connect-hub`](../hub/README.md), calls it
from the browser and from the phone;
[`@kestack/connect-deploy`](../deploy/README.md) puts the two in one Worker
and deploys it.

A Plugin UI never calls Cloud: it runs only in a Hub frame and asks the Hub,
which calls Cloud on its own origin, signed in
([ADR 0067](../docs/adr/0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md)).
So every route of a Plugin lives under `/p/<plugin>/` on that one origin:

| Method        | Path                                     | Who may call                  | What it does                                                                                           |
| ------------- | ---------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET`         | `/auth`                                  | anyone                        | Where to sign in.                                                                                      |
| `POST`        | `/rpc/heartbeat`                         | the CLI, signed in, no Origin | `HeartbeatApi`; 426 when it sends no contract Generations, or another Heartbeat Generation.            |
| `POST`        | `/rpc/app`                               | the Hub, signed in            | `HubApi`.                                                                                              |
| `POST`        | `/rpc/live/<computer>`                   | the Hub, signed in            | Follows every Plugin on one Computer (the Live line).                                                  |
| `POST`        | `/rpc/agents/<c>`, `/rpc/chats/<c>`      | the Hub, signed in            | A Computer's agents and Chats; mints each Chat credential.                                             |
| `POST`        | `/mcp`                                   | a Credential, never a page    | The one MCP for every Plugin.                                                                          |
| any           | `/p/<plugin>/c/<computer>/<rest>`        | the Hub, signed in; `mayCall` | Signed and streamed to `/plugins/<plugin>/<rest>` on that Computer: calls, streams, Files with ranges. |
| `GET`, `HEAD` | `/p/<plugin>/bundle.json`                | the Hub, signed in            | The Plugin UI's `Bundle`, from the newest Computer that runs it.                                       |
| `GET`, `HEAD` | `/p/<plugin>/<Bundle file>`              | the Hub, signed in            | One file of that Bundle, from the same Computer.                                                       |
| `POST`        | `/p/<plugin>/link`                       | the Hub, signed in            | A signed link to one File, good for a day.                                                             |
| `GET`, `HEAD` | `/p/<plugin>/file/<token>`               | whoever holds the link        | That one File, forwarded with its range.                                                               |
| `GET`, `HEAD` | `/releases/<file>`                       | anyone                        | A Release archive the Worker was built with.                                                           |
| `GET`, `HEAD` | `/connect/hub-bundle.json` and its files | anyone                        | The Hub's own Bundle for a native Shell.                                                               |
| any           | anything else                            | anyone                        | The Hub.                                                                                               |

"The Hub" is a request from the Worker's own origin or from the Hub inside
Connect's apps (`capacitor://kestack-page.invalid`, `https://kestack-page.invalid`), which gets
CORS and is signed in only by its bearer, never a cookie. A read with no
Origin is taken too, unless the browser says it came from another site.
Cloud keeps no Plugin files and imports no Plugin's code.

A Plugin's Bundle lists the files of the Computer it was taken from by
their own names, `ui.mjs`, `ui.css`, `assets/icon.svg` when there, and
`index.html` when the Computer's CLI builds one, so a page kept from one
Computer opens whole when another serves the same Version. Each file is
fetched beside `bundle.json`, at `/p/<plugin>/<file>`, from the newest
Computer that runs it. That page is the entry a native Shell opens at its
root; without one the entry is `ui.mjs`, and the Hub on the web builds the
frame's page itself.

Nothing a Computer answers runs on the Hub's origin. Every forwarded answer
carries `Content-Security-Policy: sandbox; default-src 'none'` and
`X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment`
unless it is a picture, clip or sound a page shows in place (PNG, JPEG, GIF,
WebP, AVIF, MP4, WebM, MP3, Ogg, WAV, M4A, AAC). The Computer's own
`Content-Security-Policy`, `Content-Disposition`, `Set-Cookie`,
`Clear-Site-Data`, `Service-Worker-Allowed`, `Link` and `Refresh` are
dropped. A call from a frame whose `expect-user` is not the signed-in
account is 409 `AccountChanged`, as the Hub's API answers.

The Worker has five parts: `rpc/` (the Heartbeat and the Hub's API),
`http/` (every other route), `mcp/` (the one MCP), `services/` (the store,
the forwarder that signs and sends to a Tunnel, and the signer of
Credentials and file links), and `db/`, a std-toolkit table on D1 of
Computers and each User's Plugin list. It is plain handlers per request; the
db keeps each change whole with atomic updates. The contracts live in
[`@kestack/connect-cloud-contract`](../contracts/cloud/README.md) and
[`@kestack/connect-plugin-contract`](../contracts/plugin/README.md). On a
deployed stage the Worker asks the Auth Worker who is calling over a service
binding. Words are in [CONTEXT.md](CONTEXT.md), decisions in
[../docs/adr/](../docs/adr/).

The package has two subpaths: `./server` is `serveOver`, `serve` and
`cloudTable` for a host, and `./testing` is the in-memory world its tests
run Cloud in, for another package's tests.

## Usage

### Test it

`pnpm test` runs Cloud over an in-memory SQLite database, through real RPC
clients as the CLI and the Hub call it, with auth-toolkit's fake Guard for
the RPCs, a cookie or bearer lookup for the rest, and a fake Tunnel that
records every forward.

```ts
import {
  cloudAs,
  reportOf,
  runningAll,
  setUp,
  signInWithTodos,
  tunnels,
} from '@kestack/connect-cloud/testing';

await setUp();
const ada = await signInWithTodos('ada');
await runningAll(ada, (cloud) => cloud.Report(reportOf('c1')));
await cloudAs(ada)(
  new Request('https://connect.kishore.test/p/todos/c/c1/rpc', {
    method: 'POST',
    headers: { cookie: ada.cookie, origin: 'https://connect.kishore.test' },
    body: '',
  }),
);
console.log(tunnels[0]?.url);
```

- `serveOver` answers every route above as one
  `(request, hub?) => Promise<Response>`; `hub` answers what is not Cloud's.
- A new User's Plugin list is empty; `signInWithTodos` adds todos first.
- `answering` sets how a fake Computer answers; otherwise each forward is
  kept in `tunnels`, so a test checks it with `verifyForward`.
- The table must be set up first; a Worker's is set up at deploy.

### Run it

Cloud does not run alone: `pnpm -F @kestack/connect-deploy dev:real` runs
it with the Hub in front, as it is deployed. See
[`@kestack/connect-deploy`](../deploy/README.md).
