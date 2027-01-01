# @kestack/auth-toolkit

One sign-in service on Cloudflare, the guard both sides of an Effect API import, and the Layers a web app or a device signs in with

## Big picture

One Cloudflare Worker, the Auth Worker, owns sign-in, sign-out and every
Sign-in, over a D1 Primary Database. It serves its own Home Page, Login
Screen, Device Screen and Consent Screen, so there is nothing else to deploy.
Every other program asks it "who is this?" instead of touching auth state.

A program reaches a User's data in one of three ways, and the doors follow
from that. A **Browser** is a web app on the Shared Cookie Domain; its
credential is the Auth Worker's cookie, which page code never reads. A
**Device** (a CLI, a TV or phone app) keeps its own Sign-in token. An
**OAuth** caller is someone else's program, such as an MCP client, holding an
Access Token after consent; the toolkit ships nothing for that side. The
root door is the contract both sides import: `Authz`, which labels every call
`public`, `ownApps` or `thirdParty(permission)`, the same for RPC, HttpApi and
MCP tools. `server` is its other half: `Guard.make` lists who may call an API,
and one `serve` per protocol answers with it. Who may call what, end to end, is
in [docs/access.md](./docs/access.md).
`client/browser` and `client/device` each provide the same `Accounts`
service, so app code does not care which one it runs on.

An app whose whole backend runs in the tab, in fake mode, cannot reach an
Auth Worker, so it uses the `fake` door instead: `signIn()`, the Sign-in
fake, a Fake its FakeWorld runs (`@kestack/kabuki/fake`), whose controls
answer each sign-in on the page that asked, gives the browser's `Accounts`
in place of `browser()`;
`fakeGuard({ callers })` takes the place of `Guard.make`, under the same
`serve`. Tests sign in with `fakeAccounts({ choose })`, and handlers' tests put
a fixed Principal behind every call with `fakeGuard({ callers, as })`.
`server`, `client/browser` and `client/device` are always the real ones: an
app picks the fake itself, in fake mode only, and a production build that
carries it fails (the Web Platform's check for `kestack-fake`). A Fake
Account's email must be at `kestack.test`.

The Guard is Middleware from
[`@kestack/rpc-toolkit`](../rpc-toolkit/README.md), and the clients keep
their Accounts in [`@kestack/std-toolkit`](../std-toolkit/README.md) tables.
[`@kestack/web-platform`](../../../platform/web-platform) builds its Gate on
`Accounts`. The pages are a static [`@kestack/kabuki`](../../kabuki) app,
an App Shell bundled into the `worker` door, that reads the Worker's JSON
under `/pages/api`.

How the code is split, how a sign-in travels through it, and where a change
goes, is in [docs/story.md](./docs/story.md). Why each security rule is as it
is, is in [docs/security.md](./docs/security.md), and the rest worth knowing
before a change in [docs/behaviour.md](./docs/behaviour.md).
The words are in [`CONTEXT.md`](./CONTEXT.md), the decisions in
[`docs/adr/`](./docs/adr/) (the doors are
[ADR 0018](./docs/adr/0018-three-caller-kinds-four-doors.md), the one Guard
for both protocols
[ADR 0020](./docs/adr/0020-one-guard-for-both-protocols-as-authz.md), the Browser
rules [ADR 0019](./docs/adr/0019-browser-callers-are-same-site-and-never-hold-tokens.md),
the fake
[ADR 0022](./docs/adr/0022-test-users-at-the-auth-worker-local-mode-becomes-the-fake.md)
and Test Users gone, one Sign-in fake
[ADR 0024](./docs/adr/0024-test-users-go-one-sign-in-fake.md),
every call labelled and every caller listed
[ADR 0033](./docs/adr/0033-every-call-is-labelled-and-every-caller-listed.md),
the names of its labels
[ADR 0035](./docs/adr/0035-labels-say-own-apps-and-third-party.md),
a native app's web view signing in through the system's sheet
[ADR 0025](./docs/adr/0025-a-native-app-signs-its-web-view-in-through-the-system-sheet-and-a-pkce-bound-code.md),
and a native app that serves its own pages being a Device
[ADR 0026](./docs/adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md)).
Every `authWorker` option is in
[`docs/auth-worker-configuration.md`](./docs/auth-worker-configuration.md),
the schema runbook in [`docs/migrations.md`](./docs/migrations.md), the
pages' design guidelines in [`docs/design.md`](./docs/design.md), and the
spec this shape was built from in [`docs/redesign.md`](./docs/redesign.md).

## Install

```sh
pnpm add @kestack/auth-toolkit
```

Peer dependencies, all optional; install the ones your doors need:

- `effect`: the root, `server`, `client/*` and `fake` doors are Effect values.
- `@kestack/rpc-toolkit`: the Guard is its Middleware, and the clients re-check through its `onExit`.
- `@kestack/std-toolkit`: `client/browser` and `client/device` keep Accounts in its StdTable adapters.
- `@kestack/kabuki`: `fake`'s Sign-in fake is made with its `Fake.make`.
- `better-sqlite3`: `worker/memory` runs SQLite in-process for tests.
- `alchemy` and `@alchemy.run/cloudflare`: `worker/alchemy` declares the D1 database in `alchemy.run.ts`.
- `react`: the pages and `GoogleButton` are React. The `worker` door carries its own bundled copy, so a deployment does not need it installed.

## Exports

### `@kestack/auth-toolkit`

| Export                                                                  | What it does                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Authz.public`                                                          | Labels one call open to anyone, signed in or not.                                                                                                                                                                             |
| `Authz.ownApps`                                                         | Labels a call, an endpoint or a group of them open to people in your own websites and apps, never to someone else's app.                                                                                                      |
| `Authz.thirdParty`                                                      | `Authz.thirdParty(permission)`: as `ownApps`, and also open to someone else's app that the person gave that permission. The one label an MCP tool takes.                                                                      |
| `Authz.Permissions`                                                     | Declares what someone else's app may ever be allowed, by area, with the words a person reads.                                                                                                                                 |
| `Authz.Policy`                                                          | Declares a rule about people, such as admins only: `check` puts it on a labelled call, `layer` decides it on the server.                                                                                                      |
| `Authz.User`                                                            | The Service a handler reads the caller's Principal from: the person, and the app they use.                                                                                                                                    |
| `Authz.Errors`                                                          | What a refused call fails with: `Unauthenticated` (401), `Forbidden` (403), `AccountChanged` (409, a Browser call whose `expect-user` is not the Active Account) and `Unavailable` (503, the Auth Worker could not be asked). |
| `User`, `Unauthenticated`, `Forbidden`, `AccountChanged`, `Unavailable` | The same under their own names, which a published contract's type declarations need.                                                                                                                                          |

### `@kestack/auth-toolkit/worker`

| Export           | What it does                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `App`            | One of your own apps for `apps`: `App.Cli({ name })` or `App.Native({ name, scheme, origins })`.               |
| `authWorker`     | Builds the Auth Worker: the better-auth instance and a fetch handler for the API, the Pages API and the pages. |
| `d1`             | Builds the Primary Database from a Cloudflare D1 binding.                                                      |
| `makeAuthWorker` | `authWorker` with built pages of its own, as `PagesApp`: the App Shell and its assets, by path.                |
| `PAGES_API_PATH` | `/pages/api`: where the pages read their data, as JSON. A host that serves the pages itself sends it here.     |

### `@kestack/auth-toolkit/worker/pages`

| Export   | What it does                                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| `assets` | The built pages, for `makeAuthWorker` in a Worker that runs from source. In this repo, `build:pages` makes them. |

### `@kestack/auth-toolkit/worker/vite`

Published as source alone, and read from `src`. A deployment's
`vite.config.ts` uses it to run the `worker` door from source under
`alchemy dev`, as `apps/auth` does. It needs `@tailwindcss/vite` and
`@vitejs/plugin-react` installed beside it.

| Export  | What it does                                                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pages` | The Vite plugins that build the Auth Worker's pages as an App Shell: Tailwind, React and Kabuki Start. `vite dev` leaves `WORKER_PATHS` to the Worker. |

### `@kestack/auth-toolkit/worker/memory`

| Export   | What it does                                                                        |
| -------- | ----------------------------------------------------------------------------------- |
| `memory` | Builds an in-memory SQLite Primary Database migrated with the shipped `.sql` files. |

### `@kestack/auth-toolkit/worker/fake-google`

For an Auth Worker on a developer's machine only. Nothing deployed may import
it; in this monorepo, lint refuses it.

| Export       | What it does                                                                                                                                                                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fakeGoogle` | Stands in for Google, as `authWorker({ signIn: { google: fakeGoogle() } })`: "Continue with Google" opens a page to pick anyone at `kestack.test`, and `/api/auth/fake/sign-in?as=ada&return_to=<url>` signs in with no clicks. Everything else is the real Auth Worker ([ADR 0032](./docs/adr/0032-local-development-signs-in-with-a-fake-google.md)). |

### `@kestack/auth-toolkit/worker/testing`

For tests on a developer's machine only. Nothing deployed may import it; in
this monorepo, lint refuses it.

| Export           | What it does                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signInForTests` | Signs a User in on an Auth Worker on `localhost`, skipping only Google, and gives the Session cookies a browser would hold, as Playwright's `addCookies` takes them. Refuses any Auth Worker elsewhere. |

### `@kestack/auth-toolkit/worker/alchemy`

| Export       | What it does                                                                   |
| ------------ | ------------------------------------------------------------------------------ |
| `d1Database` | Declares the D1 database as an Alchemy resource with the package's migrations. |

### `@kestack/auth-toolkit/server`

| Export       | What it does                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `Guard.make` | Says once who may call an API: its `name` and `address`, its `authWorker`, and its `callers`: websites, apps and third parties. |

### `@kestack/auth-toolkit/server/rpc/http`, `/server/rpc/websocket/long-running`, `/server/rpc/websocket/durable-object`, `/server/http-api`, `/server/mcp`

Each has one `serve(guard, …)`, a door of its own so a Worker bundles only the
server it runs. All answer CORS and, with `thirdParties`, the API's Protected
Resource Metadata; the two WebSocket ones do neither. Both check a call the same
way, and close a socket whose person signed out or changed.

| Export                                             | What it does                                                                                                                                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `serve` from `rpc/http`                            | Answers an RpcGroup over HTTP: `serve(guard, group, handlers, { services })`.                                                                                                                                    |
| `serve` from `rpc/websocket/long-running`          | Answers an RpcGroup over WebSockets in a program that keeps running: `serve(guard, group, handlers, { path })`, a route for its `HttpRouter`.                                                                    |
| `serve` from `rpc/websocket/durable-object`        | Answers an RpcGroup over the hibernating WebSockets of the Durable Object it runs in.                                                                                                                            |
| `SIGN_IN_CHANGED` from either `rpc/websocket` door | The close code of such a socket, 4001; rpc-toolkit's client opens a new one by itself.                                                                                                                           |
| `serve` from `http-api`                            | Answers an Effect HttpApi.                                                                                                                                                                                       |
| `serve` from `mcp`                                 | Answers a Toolkit as an MCP server at the Guard's `address`; a caller sees only the tools it has the permission for.                                                                                             |
| `serveTools` from `mcp`                            | Answers tools that are read anew on each request, for the caller asking, such as another server's: each a `ThirdPartyTool`, with its `permission` and its `call`. `resources` adds what may be read beside them. |

### `@kestack/auth-toolkit/client`

| Export                  | What it does                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `Accounts`              | The Service for who is signed in on this client: state, sign in, switch, sign out.                                          |
| `AccountsState`         | The `Checking`, `SignedIn` (and its `switchingTo`) and `SignedOut` (and the Accounts still signed in) states, and `$match`. |
| `AuthWorkerUnavailable` | Error when the Auth Worker could not be asked: unreachable, a server error, or an unreadable answer.                        |
| `AuthWorkerRejected`    | Error when the Auth Worker refused the request, with its reason.                                                            |
| `DeviceLoginFailed`     | Error when a Device Login was denied, its code expired, or its Auth Worker moved.                                           |
| `AccountLimitReached`   | Error when one more Account would pass the limit.                                                                           |
| `SignInCancelled`       | Error when the person closed the sign-in sheet before signing in; nothing changed.                                          |
| `signedElsewhere`       | The Guard's client half for a program that hands its guarded calls to another, which signs and sends them.                  |

### `@kestack/auth-toolkit/client/browser`

| Export                      | What it does                                                                                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `browser`                   | `Accounts` over the Auth Worker's cookie, plus the signing of every guarded call; `returnTo` says where a sign-in that names none comes back to, `maxAccounts` how many it may hold, `sheet` the system's sign-in sheet a native app signs in through. |
| `makeCache`                 | The remembering `browser` does with its `cache`, for a client over another Auth Worker, as the Sign-in fake's.                                                                                                                                         |
| `browserAccountsTable`      | The StdTable the optional `cache` remembers the Accounts last signed in in, without tokens, so `state` starts `Checking { last }`; forgotten only by a sign-out asked here or a signed-out answer to that first check.                                 |
| `browserAccountsMigrations` | That table with the steps from its older versions: what a database's `setup` takes, run before the first `browser`.                                                                                                                                    |
| `rememberedAccounts`        | The Accounts that `cache` remembers as last signed in, without tokens; none when it remembers none. Provide it the same Layer of `browserAccountsTable`.                                                                                               |

### `@kestack/auth-toolkit/client/device`

| Export                     | What it does                                                                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `device`                   | `Accounts` over stored Sign-in tokens, signing in by Device Login, or through `sheet` where one is available, and every guarded call with a bearer. |
| `deviceAccountsTable`      | The StdTable the Sign-in Store keeps each Account and its token in.                                                                                 |
| `deviceAccountsMigrations` | That table with the steps from its older versions: what a database's `setup` takes, run before the first `device`.                                  |
| `DeviceSignIn`             | The Active Account's Sign-in on this Device, with its token: now, and each time any program on the Device changes it.                               |

### `@kestack/auth-toolkit/fake`

| Export              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signIn`            | The Sign-in fake, a Fake for a FakeWorld, given an optional `cache` as `browser`'s and who it `startsAs`, nobody by default: who is signed in on this browser and the sign-in asking who, its controls `SignInAs` and `Cancel` answering it in place, `SignInElsewhere` signing in as another program on the device would and `EndSignIn` ending the Active Account's Sign-in, and its Layer the browser's `Accounts`, a Device's `DeviceSignIn` and signing over it. |
| `fakeAccounts`      | `Accounts` over a Sign-in fake of its own whose every sign-in `choose` answers, for tests.                                                                                                                                                                                                                                                                                                                                                                            |
| `fakeGuard`         | A Guard for any `serve` that reads each call's Fake Token, or puts `as` behind every call, and asks no one. It still holds callers to its `callers`.                                                                                                                                                                                                                                                                                                                  |
| `fakeSignIn`        | A fake User on a Sign-in of its own, as a device signed in as them holds one, to put behind every call with `fakeGuard`'s `as`, signed in with the app named third; null outside kestack.test.                                                                                                                                                                                                                                                                        |
| `fakeSigning`       | The Guard's client half for such a device: every call signed as its own Sign-in (nobody's, never sent), whatever other Signing is around, such as a browser tab's Accounts.                                                                                                                                                                                                                                                                                           |
| `fakeDeviceSigning` | The Guard's client half for a device on the `signIn` fake: every call signed with its `DeviceSignIn`'s token, as `device` signs, so a program on the device and a browser tab's Accounts can share one page.                                                                                                                                                                                                                                                          |

### `@kestack/auth-toolkit/google-button`

| Export         | What it does                                                                                                                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GoogleButton` | Google's own sign-in button, as its branding guidelines draw it, with Google Sans fetched only on a page that draws it. `theme="contrast"` is dark on a light page and light on a dark one, `size="large"` is 52px tall, and `children` take the place of its logo and words. |
| `GoogleLogo`   | The "G" alone, in Google's colours, for a `GoogleButton` with `children`.                                                                                                                                                                                                     |

Its font file is imported with a `?url` suffix, so the app's bundler must resolve such imports, as Vite does.

## Usage

### A Browser app and its RPC backend

The contract labels `WhoAmI`; the backend at `api.example.com` lists the web
app and serves it; the web app at `app.example.com` provides `browser({ url })`
and calls it. Lifted from `src/app/server/tests/rpc-http.test.ts` and
`src/app/client/browser/tests/browser.test.ts`.

```ts
// api.ts, imported by both sides
import { Authz } from '@kestack/auth-toolkit';
const WhoAmI = Rpc.make('WhoAmI', { success: Schema.String }).pipe(
  Authz.ownApps,
);
export const Api = RpcGroup.make(WhoAmI);
export const Handlers = Api.toLayer({
  WhoAmI: () => Effect.map(Authz.User, ({ user }) => user.email),
});

// server.ts
import { Guard } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
const guard = Guard.make({
  name: 'Example',
  authWorker: 'https://auth.example.com',
  address: 'https://api.example.com',
  callers: {
    websites: ['https://app.example.com'],
    apps: ['acme-cli'],
    thirdParties: 'none',
  },
});
export default { fetch: serve(guard, Api, Handlers) };

// app.ts
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Accounts } from '@kestack/auth-toolkit/client';
import { browser } from '@kestack/auth-toolkit/client/browser';
const whoAmI = Effect.gen(function* () {
  const state = yield* (yield* Accounts).check;
  if (state._tag === 'SignedOut') return yield* (yield* Accounts).signIn();
  const api = yield* RpcClient.make(Api);
  return yield* api.WhoAmI();
}).pipe(
  Effect.scoped,
  Effect.provide(client(Api, { url: 'https://api.example.com/rpc' })),
  Effect.provide(browser({ url: 'https://auth.example.com' })),
);
```

- The Auth Worker is `authWorker({ url, secret, database: d1(env.DB), cookieDomain: '.example.com', brand, signIn: { google }, apps })`; every origin under `cookieDomain` is trusted and no other is.
- A call without a label does not compile, and neither does a Guard without all three of `callers`. `serve` answers CORS from the same list, so a backend writes none.
- `Guard.make({ service: env.AUTH })` asks over a service binding instead of the public network.
- `browser` sends the cookie (`credentials: 'include'`) and an `expect-user` header naming the Active Account on every guarded call; the transport needs no options.
- A WebSocket keeps the cookie it opened with, so every tab's live connections open again when the Active Account changes, with nothing for the app to do.
- When another tab switched Accounts, the backend fails the call `AccountChanged` before the handler runs, and `Accounts` checks again by itself.
- A Batched RPC Request is verified once, and the cookies the Auth Worker refreshed go on its response.
- `signIn()` leaves the page for the Login Screen and never completes in place; `signIn({ provider: 'google', returnTo })` leaves for Google at once, from the app's own screen, as the Login Screen's button does, a failure landing on the Login Screen, and past `browser({ maxAccounts })` (5 unless given) fails `AccountLimitReached`. Coming back to the page with the browser's Back button fails either `SignInCancelled`.
- In a native app's web view, which Google refuses to sign in, `browser({ url, sheet })` signs in through the system's sign-in sheet and `signIn` completes in place; closing the sheet fails `SignInCancelled`. The app adapts its native plugin to `SignInSheet` (`scheme`, `available`, `open`), and the Auth Worker lists the app in `apps`, as `App.Native` with that scheme ([ADR 0025](./docs/adr/0025-a-native-app-signs-its-web-view-in-through-the-system-sheet-and-a-pkce-bound-code.md)).
- In fake mode, the Sign-in fake's Layer (`signIn({ cache })` in the app's FakeWorld) replaces `browser({ url })` and `fakeGuard({ callers })` replaces `Guard.make`; the contract and the app's calls stay the same, and `signIn()` waits on the same page for the fake's `SignInAs` or `Cancel` control instead of leaving it.
- `switchTo(userId)` is a round trip: until it is confirmed the state is `SignedIn` with `switchingTo`, and calls still act as the Account before; one that fails leaves the state as it was and fails ([ADR 0021](./docs/adr/0021-an-account-switch-under-way-is-state.md)).

### A CLI signing in as a Device

`device` keeps each Account's Sign-in token in a StdTable the program
chooses; here SQLite, so the Accounts last between runs. Lifted from
`src/app/client/device/tests/device.test.ts`.

```ts
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Accounts } from '@kestack/auth-toolkit/client';
import {
  device,
  deviceAccountsMigrations,
  deviceAccountsTable,
} from '@kestack/auth-toolkit/client/device';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { NodeSQLite } from '@kestack/std-toolkit/sqlite/node';

const at = {
  database: NodeSQLite.database({ path: `${homedir()}/.acme/auth.db` }),
  tableName: 'auth-device-accounts',
};
const accounts = device({
  url: 'https://auth.example.com',
  app: 'acme-cli',
  version: '1.4.0',
  storage: SQLite.layer(deviceAccountsTable, at),
});

const login = Effect.flatMap(Accounts, (accounts) =>
  accounts.signIn({ account: 'ada@example.com' }),
);

const whoAmI = Effect.gen(function* () {
  const api = yield* RpcClient.make(Api);
  return yield* api.WhoAmI();
}).pipe(
  Effect.scoped,
  Effect.provide(client(Api, { url: 'https://api.example.com/rpc' })),
);

await Effect.runPromise(
  SQLite.setup(deviceAccountsMigrations, { ...at, mode: 'persistent' }),
);
await Effect.runPromise(
  Effect.andThen(login, whoAmI).pipe(Effect.provide(accounts)),
);
```

- `signIn` prints a link to `/device?code=…&account=…` and its code, and opens the browser when `o` is pressed (`open: 'auto'` opens it at once; without a terminal it only prints). It completes once the User approves.
- Every guarded call carries the Active Account's token as a bearer. The same backend accepts it with no change: it is a Sign-in, not an Access Token ([ADR 0010](./docs/adr/0010-device-login-is-a-first-party-session.md)).
- `app` is its id in the Auth Worker's `apps`: one that is not listed gets no code. The Sign-in remembers it, and a Guard lists it under `callers.apps`.
- The Device sends `acme-cli/1.4.0 (<hostname>)` as its User-Agent, so the Home Page lists it as "acme-cli on <hostname>".
- Start-up asks nobody: the stored Accounts are trusted until `check` or a refused call.
- A refused call fails at once, and is checked with the Auth Worker beside it, for five seconds at most. A sign-out revokes there for five seconds at most, finding the Auth Worker included, and forgets the token either way. An Auth Worker that stalls never holds a call or a sign-out.
- `url` may be an Effect, read at each call to the Auth Worker, for a Device whose Auth Worker can move: signing in, checks and sign-outs all go to the one it names then. A sign-in begun at an Auth Worker it has moved from fails `DeviceLoginFailed` with `reason: 'moved'` and keeps nothing.
- A native app that serves its own pages, such as at `capacitor://localhost`, is a Device too, since no cookie reaches them ([ADR 0026](./docs/adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md)). `device({ url, app, version, storage, sheet })` takes the same `SignInSheet` as `browser({ sheet })`: while it is available, `signIn()` (or `signIn({ provider: 'google' })`) opens the sheet, redeems its code for a Sign-in token, and completes in place; closing it fails `SignInCancelled`. The Home Page lists it as "connect on iPhone". The Auth Worker lists the app in `apps`, as `App.Native` with its `scheme` and its pages' `origins`.

### An MCP server someone else's app may use

The API says what may be allowed and in which words; the Auth Worker lists only
its address. Lifted from `src/app/server/tests/mcp.test.ts`.

```ts
// the Auth Worker
authWorker({ ...config, thirdPartyApis: ['https://mcp.example.com/mcp'] });

// the MCP server
import { Authz } from '@kestack/auth-toolkit';
import { Guard } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/mcp';

const Can = Authz.Permissions({ Notes: { read: 'Read your notes' } });

const Tools = Toolkit.make(
  Authz.thirdParty(Can.Notes.read)(
    Tool.make('read_notes', { success: Schema.String }),
  ),
);

const guard = Guard.make({
  name: 'Notes',
  authWorker: 'https://auth.example.com',
  address: 'https://mcp.example.com/mcp',
  callers: { websites: 'none', apps: 'none', thirdParties: Can },
});

export default {
  fetch: serve(
    guard,
    Tools,
    Tools.toLayer({
      read_notes: () =>
        Effect.map(Authz.User, ({ user }) => `Notes of ${user.name}`),
    }),
    { version: '1.0.0' },
  ),
};
```

- A caller nobody signed gets a 401 whose `WWW-Authenticate` points at the API's Protected Resource Metadata, which is how an MCP client finds the Auth Worker.
- A tool the caller has no permission for is not in its list and cannot be called.
- Access Tokens are checked against the Auth Worker's keys, asking it nothing per call ([ADR 0007](./docs/adr/0007-access-tokens-are-verified-locally-against-jwks.md)). One made for another API is refused.
- A client is known by the web address of a document about it (Client ID Metadata Documents), so there is nothing to set up per client. One that can only register itself cannot connect ([ADR 0033](./docs/adr/0033-every-call-is-labelled-and-every-caller-listed.md)).
- `serve` speaks MCP 2026-07-28, and 2025-03-26 to 2025-11-25 for older clients such as Codex. It keeps no sessions.
