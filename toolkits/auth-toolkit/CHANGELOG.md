# @kestack/auth-toolkit

## 0.0.7

### Patch Changes

- [`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9) Thanks [@pkishorez](https://github.com/pkishorez)! - A native app that serves its own pages signs in as a Device through the Sign-in Sheet. `device({ sheet })` takes the same `SignInSheet` as `browser({ sheet })` and redeems the sheet's code with `as: "device"` for a Sign-in token, completing in place. The Auth Worker's new `deviceOrigins` lets those pages' origins call `/get-session`, `/sign-out` and `/native/redeem` through CORS, without credentials. See ADR 0026.

  The auth worker lets `capacitor://localhost` and `https://localhost` in as Device origins.

- [#161](https://github.com/pkishorez/monorepo/pull/161) [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A native app's web view can now sign in. Google refuses to sign in inside a web view, so `browser({ sheet })` signs in through the system's sign-in sheet instead and finishes on the same page. Page code still never holds a token.

  **Minor**

  - `browser({ sheet })` takes a `SignInSheet`: the app's scheme, whether a sheet can open here, and how to open one. While a sheet is available, `signIn()` and `signIn({ provider: 'google' })` open it and complete in place, with the new Account active. Without one, sign-in leaves the page as before.
  - `SignInCancelled`, from `client`, is the error when the person closes the sheet. Nothing changes.
  - `authWorker({ nativeSchemes })` lists the schemes a native app may be opened with when its sheet ends. Without it, native sign-in is off. The Auth Worker serves `GET /api/auth/native/start` for the sheet and `POST /api/auth/native/redeem` for the page. The sheet ends on `<scheme>://signed-in?code=…`, and only the page holding the PKCE verifier can redeem that code, within three minutes and once.
  - The web view gets a Sign-in of its own beside its other Accounts. Signing out there leaves the sheet's Sign-in alone.
  - The auth worker lists `app.kishore.hybrid`.

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - Auth now has two modes only, real and fake. Test Users are gone, replaced by one Sign-in fake. A Browser app can sign in with Google from its own screen, and Google's own button is now one component.

  **Breaking**

  - Pick the Sign-in fake from `@kestack/auth-toolkit/fake` yourself, in fake mode only. The `kestack-fake-auth` export condition is gone, so `server`, `client/browser` and `client/device` always give the real ones.
  - Sign in a fake User through `/fake` instead of using Test Users. Test Users are removed:
    - `testUsers` on `authWorker`, `auth.rpc`, `auth.http`, `authAs` and `verify`
    - `test` on the Principal and the Account
    - `signIn({ test })`
    - `TestSignInRefused` and `TestSignInUnsupported`
    - the Login Screen's test form
  - The Guard and `admit` no longer treat `.test` emails specially.
  - `/fake`: stop using `fakeChooser` and `fakeAccountsTable`. They are gone. Fake Accounts now live in the Sign-in fake.
  - Pass `fakeAccounts` only `{ choose }`. A choice outside `kestack.test` signs nobody in.
  - Install `@kestack/kabuki` to use `/fake`. It is now an optional peer dependency.
  - Look for the mark `kestack-fake` in the Web Platform's production check. Every fake now carries that mark.
  - Write `AccountsState.SignedOut({ accounts: [] })` where you build the state. `AccountsState.SignedOut` now carries `accounts`: those still signed in here, with none active.
  - Install `effect` `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` `2.0.0-beta.87`.
  - Store `deviceAccountsTable` and `browserAccountsTable` with a binding. They are now made StdTables, following std-toolkit's ADR 0009. `SQLite.bind(deviceAccountsTable, { database, mode })` gives the `layer` for `device({ storage })` and the `setup` to run first. `IDB.bind` and `Memory.bind` work the same way.

  **Minor**

  - `signIn({ provider: 'google', returnTo })` on `browser()` goes straight to Google, without the Login Screen, and comes back to `returnTo`. If it fails, it lands on the Login Screen, which says why.
  - `browser({ returnTo })` sets where a sign-in that names no `returnTo` comes back to.
  - `browser({ maxAccounts })` defaults to 5. A `provider` sign-in past the limit fails with `AccountLimitReached`.
  - `rememberedAccounts`, `makeCache` and the `CacheStorage` type, from `client/browser`, give the Accounts the `cache` remembers as last signed in, without tokens.
  - `GoogleButton`, from the new `@kestack/auth-toolkit/google-button`, is Google's own sign-in button, with Google's wording only. It takes a `light`, `dark` or `auto` theme. `auto` is dark under `.dark`, `data-theme="dark"` or `data-ui-theme="dark"`.
  - `signIn({ cache })` from `/fake` is the Sign-in fake for a Fake World. Its controls are `SignInAs`, `Cancel` and `EndSignIn`. Its Layer gives the browser's `Accounts` and signing.
  - `fakeSignIn(email, id)` and `fakeSigning(signIn)` from `/fake` give a device its own Sign-in, with every call signed as that device. Put it behind `fakeGuard.rpc({ as })`.
  - `makeAuthWorker` from `/worker` pairs the Auth Worker with a pages app of its own.

  **Patch**

  - The Login Screen and the Device Screen show Google's own button. It uses only Google's wording, and the line above it names the account.
  - When no Account is active, the Accounts still signed in count toward `maxAccounts`.
  - When no Account is active, no other Account becomes active on its own. The User picks one, and `switchTo` makes it active.
  - Each fake Control describes what it does in its payload's `description`, so DevTools shows it.
  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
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
