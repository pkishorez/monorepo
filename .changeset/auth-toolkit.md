---
'@kestack/auth-toolkit': patch
---

**Minor**

- `DeviceSignIn`, provided by `device()` and the Sign-in fake, gives a program the sign-in its Device keeps, token included, and tells when another program on the Device changes it.
- The Sign-in fake's `SignInElsewhere` control signs someone in without the app asking, as a terminal does.

A device sign-in in a native app or a browser no longer fails to start: where the bundler gives an empty `node:os`, the device names itself by its system instead.

`fakeDeviceSigning` signs a device's calls with the `signIn` fake's `DeviceSignIn`, as `device` does, so a program on a device and a browser tab can share one page.

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.

**Breaking:** a call without a label no longer compiles. Every call and endpoint takes `Authz.public`, `Authz.required` or `Authz.shared(permission)`. `Authz.required` no longer lets in someone else's app.

**Breaking:** `Authz.scope`, `Authz.policy` and the errors on `Authz` itself are gone. Use `Authz.shared(Can.Todos.read)` with `Authz.Permissions`, a class from `Authz.Policy`, and `Authz.Errors.Forbidden`.

**Breaking:** `auth.rpc`, `auth.http`, `authAs` and `verify` are gone from `server`. A backend says who may call it with `Guard.make({ name, authWorker, address, callers })`, and answers with the `serve` from `server/rpc/http`, `server/rpc/websocket/long-running`, `server/rpc/websocket/durable-object`, `server/http-api` or `server/mcp`. `serve` answers CORS too, so take out your own.

**Breaking:** `fakeGuard.rpc` and `fakeGuard.http` are one `fakeGuard({ callers, as })`, given to the same `serve`.

**Breaking:** `authWorker` takes `signIn: { google, admit, maxAccounts }` in place of the three options, `apps` in place of `nativeSchemes` and `deviceOrigins`, and `sharedApis` in place of `oauth.resources`. A CLI whose `app` is not in `apps` can no longer sign in, so list each one before you deploy.

**Breaking:** someone else's app can no longer register itself with the Auth Worker. It is known by the web address of a document about it.

- A Sign-in remembers the app that made it, and an API lets in only the apps it lists. Everyone signed in today stays signed in.
- A person sees each app's connections on the Home Page, and what each may do. They may keep a note on a sign-in or a connection, written when they approve it or later.
- The Consent Screen shows the app's web address and the API's name, and lets a person leave out a permission. It is shown for every new connection.
- The Consent Screen always says that the app will see the person's name and email address.
- An Access Token lasts ten minutes, not an hour.
- Removing an app also ends an approval it has not used yet. So does a token it asks for at that same moment. better-auth's own addresses for adding apps and managing approvals are closed.
- `Guard.make` and `Authz.Permissions` refuse a name or words the Auth Worker could not show a person: blank, or over 200 characters.
- When a device sign-in is approved and denied at once, the first answer holds.
- A request that brings an authorization is never known by its cookie, a web socket's opening included.
- A request signed with a token never gets a cookie back from the Auth Worker.
- The database gains a table and a column, by the migration that ships with the package.

`server/rpc/websocket/long-running` guards the WebSockets of a program that keeps running, with the same checks as a Durable Object's: `serve(guard, group, handlers, { path })`.

Every tab opens its live connections again as soon as the Active Account changes. Before, a tab could stay on the socket of the person before, and the first save there by the next person was refused with `AccountChanged`.

An MCP server also answers clients that speak an older MCP, from 2025-03-26 on, such as Codex. `serveTools` in `server/mcp` answers tools that are only known when someone asks, each with its permission.
