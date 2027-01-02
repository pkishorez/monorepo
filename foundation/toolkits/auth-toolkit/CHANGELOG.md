# @kestack/auth-toolkit

## 0.0.9

### Patch Changes

- [#179](https://github.com/pkishorez/monorepo/pull/179) [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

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

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`487284e`](https://github.com/pkishorez/monorepo/commit/487284edd88bfff8809aea0fb2ec3687ee80cf3a), [`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a)]:
  - @kestack/kabuki@0.0.9
  - @kestack/replica-toolkit@0.0.9
  - @kestack/rpc-toolkit@0.0.9
  - @kestack/std-toolkit@0.0.9

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
  - `/worker/vite` is published, as source. It needs `@tailwindcss/vite` and `@vitejs/plugin-react` beside it.

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`3abe2ee`](https://github.com/pkishorez/monorepo/commit/3abe2ee7ffb5c31eadef47475eb1f6be20ef4ea4)]:
  - @kestack/kabuki@0.0.7
  - @kestack/replica-toolkit@0.0.8
  - @kestack/rpc-toolkit@0.0.8
  - @kestack/std-toolkit@0.0.8

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Sign-in now has two modes, real and fake. Phone apps can sign in, an app can show Google's button on its own screen, and the sign-in pages open offline.

  **Breaking**

  - Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.
  - Test Users are gone, with every `test` and `testUsers` option. Use the Sign-in fake from `/fake`.
  - Choose the fake yourself, in fake mode only. The `kestack-fake-auth` export condition is gone.
  - `fakeChooser` and `fakeAccountsTable` are gone, and `fakeAccounts` takes only `{ choose }`. `/fake` needs `@kestack/kabuki`, a new optional peer.
  - Bind `deviceAccountsTable` and `browserAccountsTable` before use, as `SQLite.bind(deviceAccountsTable, { database, mode })`. They are now made StdTables.
  - `AccountsState.SignedOut` now carries `accounts`: those still signed in here.

  **Minor**

  - `signIn({ provider: 'google', returnTo })` goes straight to Google, without the Login Screen.
  - `/google-button` is Google's own button, light, dark or following the page.
  - `browser({ sheet })` signs a phone app's web view in through the system's sheet. `device({ sheet })` does it for an app that serves its own pages. Turn them on with `authWorker({ nativeSchemes, deviceOrigins })`.
  - `browser({ maxAccounts })` limits how many Accounts are signed in, 5 by default.
  - `rememberedAccounts` gives the Accounts last signed in here.
  - `signIn`, `fakeSignIn` and `fakeSigning`, from `/fake`, fake sign-in in a Fake World.
  - `makeAuthWorker` pairs the Auth Worker with pages of your own.
  - `auth.rpc`, `auth.http` and `verify` take `service`, a binding to the Auth Worker.
  - `signInForTests`, from `/worker/testing`, signs a User in on an Auth Worker running on this machine, skipping Google, and gives the cookies a browser would hold. It refuses an Auth Worker that is not on `localhost`. For local tests only: never import it from deployed code.

  **Patch**

  - The sign-in pages are a static app that installs and opens offline, and every page says what went wrong, with Try again.
  - When no Account is active, no other becomes active on its own. Those still signed in count toward `maxAccounts`.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`efacd4d`](https://github.com/pkishorez/monorepo/commit/efacd4d39df4e0755c922bd76c9b940207981b9d), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/replica-toolkit@0.0.7
  - @kestack/rpc-toolkit@0.0.7
  - @kestack/std-toolkit@0.0.7

## 0.0.6

### Patch Changes

- Updated dependencies [[`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed)]:
  - @kestack/std-toolkit@0.0.6
  - @kestack/rpc-toolkit@0.0.6

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`278b105`](https://github.com/pkishorez/monorepo/commit/278b1054fcc9b53036a7df5b44fe90c21dbde480) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Every Plugin runs at a Release Cloud Connect names, and Code calls it at the Release it was built with.

  **Breaking:** ke-connect, Cloud Connect and Code must update together; nothing reads data from earlier releases. Update with `npm i -g @kestack/connect@latest`, and delete an old `code.db`.

  - Each Plugin is served only at `/<plugin>/<sha256>/rpc`; another Release gets close code 4409, `PLUGIN_MISMATCH`.
  - A Connection older than the Minimum Connect stops and says how to update. It starts its Plugins at the last wanted Releases while Cloud Connect is down.
  - A Connection that signed in before starts while Cloud Connect is down.
  - Cloud Connect has its own export, `@kestack/connect/cloud`; those names left `@kestack/connect/code`.
  - `pnpm release:plugin` builds a Plugin and adds it to its Release Log.
  - `@kestack/cli-platform`: `Downloads.fetch` takes `file:` URLs. A new Plugin process starts only after the old one exits. Of many `single` claims at once, exactly one wins.
  - `@kestack/auth-toolkit`: a Device's `url` may be an Effect, so it follows an Auth Worker that moves.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`139011f`](https://github.com/pkishorez/monorepo/commit/139011fe37d4cb1960fb30091f42308cf56e0dd2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Two `ke-connect serve` of one Connection at once: only one signs in; the other says it is already running. A Device sign-in gives up as soon as its Auth Worker moves.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`0bed3f8`](https://github.com/pkishorez/monorepo/commit/0bed3f83e9701bcb850c94f4d7864445a5f9108d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A signed-in reload opens straight from what this device kept, with no flash of loading screens. Switching Account draws the next one in one step.

  `browser`'s `cache` remembers the last Accounts, so `state` starts `Checking { last }`. A cache that can't be read or written logs a warning.

- Updated dependencies [[`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e), [`6a64461`](https://github.com/pkishorez/monorepo/commit/6a6446178baa61df7df5cc1b8272ae56e38c962c)]:
  - @kestack/std-toolkit@0.0.5
  - @kestack/rpc-toolkit@0.0.5

## 0.0.4

### Patch Changes

- [#91](https://github.com/pkishorez/monorepo/pull/91) [`2642a80`](https://github.com/pkishorez/monorepo/commit/2642a80efb0ca75b2f2698f739914525de95f98e) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `pnpm dev` signs in with auth-toolkit's Fake everywhere, through the `kestack-fake-auth` export condition, and serves every backend on the site's own origin at `/rpc-<name>`, so one tunnel reaches the whole app; `pnpm dev:real` keeps the Auth Worker. A Fake Account's email must be at `kestack.test`, and `fakeGuard` makes the User from it again. The Web Platform fails any build that carries the Fake, and its `backend` gives a Worker's build the same switch.
- Updated dependencies []:
  - @kestack/rpc-toolkit@0.0.4
  - @kestack/std-toolkit@0.0.4

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - auth-toolkit is rebuilt around three Caller Kinds (Browser, Device, OAuth).

  - Breaking: one `server` door with `auth.rpc({ url })` and `auth.http({ url })`; Local mode is gone, replaced by the `fake` door (`fakeAccounts`, `fakeGuard`).
  - Test Users (emails ending in `.test`) sign in without Google, once a guard allows them with `testUsers: true`.
  - `AccountsState.SignedIn` says `switchingTo` during an Account Switch.
  - better-auth 1.7.12: a migration drops `account.issuer`.

- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/rpc-toolkit@0.0.3
  - @kestack/std-toolkit@0.0.3

## 0.0.2

### Patch Changes

- Updated dependencies []:
  - @kestack/rpc-toolkit@0.0.2
  - @kestack/std-toolkit@0.0.2

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Breaking: the entry points are cut by who imports them.

  - `worker`, `worker/memory`, `worker/alchemy`: the Auth Worker and its database. `alchemy/d1`, `database/d1` and `database/memory` are gone.
  - `guard`: `Authz`, the contract both sides share. Replaces `rpc`, `rpc/server`, `http-api` and `http-api/server`.
  - `server` and `server/cloud`: checking calls on a Backend, with a `device` Resolver that reads a Name Token and a `cloud` one that asks the Auth Worker. `server/access-token` and `server/mcp` are gone.
  - `client`, `client/web`, `client/cli`: signing in. `cli` is now `client/cli`.
  - Running sign-in in a web app (the Gate, each Account's Session, `createApp`) is `@kestack/web-platform`'s.

  New: several Signed-in Accounts per browser, with an account switcher on every Auth Worker screen and `multiSession: { maximumAccounts }` on `createAuthWorker` (default 5). Signing in by name works on a device Backend without Google or the Auth Worker. Needs Effect `^4.0.0`; the `react` peer accepts any React 19.

- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9), [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - @kestack/rpc-toolkit@0.0.1
  - @kestack/std-toolkit@0.0.1
