---
'@kestack/auth-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** `alchemy` and `@alchemy.run/cloudflare` must be `2.0.0-beta.88`. The first deploy upgrades the Cloudflare state store of the whole account, and an older Alchemy then refuses it: update every project that shares the store together.
- **Breaking:** `better-sqlite3` must be `13.2.0`, and `@tanstack/db` `^1.0.0-rc.1.10`.
- **Breaking:** a call without a label no longer compiles. Every call and endpoint takes `Authz.public`, `Authz.ownApps` or `Authz.thirdParty(permission)`. `Authz.ownApps` is the new name of `Authz.required`, and does not let in someone else's app.
- **Breaking:** `Authz.scope`, `Authz.policy` and the errors on `Authz` itself are gone. Use `Authz.thirdParty(Can.Todos.read)` with `Authz.Permissions`, a class from `Authz.Policy`, and `Authz.Errors.Forbidden`.
- **Breaking:** `auth.rpc`, `auth.http`, `authAs` and `verify` are gone from `server`. A backend says who may call it with `Guard.make({ name, authWorker, address, callers })`, and answers with the `serve` from `server/rpc/http`, `server/rpc/websocket/long-running`, `server/rpc/websocket/durable-object`, `server/http-api` or `server/mcp`. `serve` answers CORS too, so take out your own.
- **Breaking:** `fakeGuard.rpc` and `fakeGuard.http` are one `fakeGuard({ callers, as })`, given to the same `serve`.
- **Breaking:** `authWorker` takes `signIn: { google, admit, maxAccounts }` in place of the three options, `apps` in place of `nativeSchemes` and `deviceOrigins`, and `thirdPartyApis` in place of `oauth.resources`. A CLI whose `app` is not in `apps` can no longer sign in, so list each one before you deploy.
- **Breaking:** someone else's app can no longer register itself with the Auth Worker. It is known by the web address of a document about it.
- **Breaking:** an Access Token lasts ten minutes, not an hour.
- **Breaking:** the Auth Worker's database gains a table and a column, by the migration that ships with the package: run it when you deploy. Nothing is removed, and everyone signed in today stays signed in.
- **Breaking:** set up the storage of `browser`'s `cache` and of `device` before you give it to them, with `setup(browserAccountsMigrations, ...)` or `setup(deviceAccountsMigrations, ...)` of its database. A std-toolkit layer no longer prepares its own table. Call the tables `auth-browser-accounts` and `auth-device-accounts`, as they were, and everyone stays signed in.

**Minor**

- A Sign-in remembers the app that made it, and an API lets in only the apps it lists.
- `server/mcp` serves an MCP server, also to clients that speak an older MCP, from 2025-03-26 on, such as Codex. `serveTools` answers tools that are only known when someone asks, each with its permission, and `resources` adds what may be read beside them, such as the pages of MCP Apps.
- `server/rpc/websocket/long-running` guards the WebSockets of a program that keeps running, with the same checks as a Durable Object's: `serve(guard, group, handlers, { path })`.
- Local development signs in without Google: `authWorker({ google: fakeGoogle() })`, from the new `worker/fake-google` door, opens a page to pick anyone at `kestack.test`, and `/api/auth/fake/sign-in?as=ada&return_to=<url>` signs in with no clicks.
- A person sees each app's connections on the Home Page, and what each may do. They may keep a note on a sign-in or a connection.
- The Consent Screen shows the app's web address and the API's name, always says that the app will see the person's name and email address, and lets a person leave out a permission. It is shown for every new connection.
- `DeviceSignIn`, provided by `device()` and the Sign-in fake, gives a program the sign-in its Device keeps, token included, and tells when another program on the Device changes it.
- `fakeDeviceSigning` signs a device's calls with the `signIn` fake's `DeviceSignIn`, so a program on a device and a browser tab can share one page. The fake's `SignInElsewhere` control signs someone in without the app asking, as a terminal does.
- In the Sign-in fake, a Device that signs in again has a new Sign-in, as from the real Auth Worker.
- `signedElsewhere` in `client` is for a program whose guarded calls another program signs and sends.
- `Guard.make` and `Authz.Permissions` refuse a name or words the Auth Worker could not show a person: blank, or over 200 characters.
- `worker/pages` is the built pages alone, for a Worker that runs from source with `makeAuthWorker`.
- `GoogleButton` takes `theme="contrast"`, which is dark on a light page and light on a dark one, `size="large"`, 52px tall, and `children` in place of its logo and words. `GoogleLogo` is the "G" alone, for those. With `aria-busy` it keeps its full look while disabled.
- The Sign-in fake may start with someone signed in: `signIn({ startsAs: { email, name } })`.
- The Sign-in fake has `GoAway` and `ComeBack`: while it is away, a check and a sign-in fail as they do when the Auth Worker can’t be reached.

**Patch**

- Every tab opens its live connections again as soon as the Active Account changes. Before, a tab could stay on the socket of the person before, and the next person's first save there was refused with `AccountChanged`.
- A device sign-in in a native app or a browser no longer fails to start where the bundler gives an empty `node:os`.
- A browser's `signIn` fails `SignInCancelled` when the person comes back with the Back button, so the page no longer waits forever.
- Removing an app also ends an approval it has not used yet, and a token it asks for at that same moment. better-auth's own addresses for adding apps and managing approvals are closed.
- A request the Auth Worker has not answered in 15 seconds fails `AuthWorkerUnavailable`. Before, one that hung held up every check, switch and sign-out after it.
- When a device sign-in is approved and denied at once, the first answer holds.
- A request that brings an authorization is never known by its cookie, a web socket's opening included, and never gets a cookie back.
- A package whose RPCs use `Authz.ownApps` builds its type declarations: `User` is exported.
- Local development with `fakeGoogle()` polls device sign-in codes every second instead of every five seconds, and asks an API that was still starting to describe itself again after one second instead of 30.
