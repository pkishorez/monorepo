# @kestack/plugin-accounts

The accounts signed in on an app, the same on the web and in its iOS, Android and desktop shells: one Effect Layer that signs in with the Auth Worker's cookie on the web and through the system's sign-in window in the apps, and signs every guarded call.

## Big picture

`@kestack/auth-toolkit` already has one `Accounts` service for who is
signed in, and two ways to run it: `browser()`, over the Auth Worker's
cookie, and `device()`, over a token the program keeps. A website is a
Browser. An app that serves its own pages is a Device, because the
cookie never reaches its pages
([ADR 0026](../../../foundation/toolkits/auth-toolkit/docs/adr/0026-a-native-app-that-serves-its-own-pages-is-a-device.md)).
And Google refuses to sign anyone in inside an app's web view, so an app
signs in through the system's own sign-in window.

`Accounts.layer({ url })` picks for where the page runs, so app code never
does:

| Where                      | Accounts over       | Signing in                                  | Kept in                                     |
| -------------------------- | ------------------- | ------------------------------------------- | ------------------------------------------- |
| Browser, installed web app | The cookie          | The page leaves for the Login Screen        | The cookie; who was signed in, in IndexedDB |
| iOS                        | The app's own token | `ASWebAuthenticationSession`                | IndexedDB                                   |
| Android                    | The app's own token | A Custom Tab                                | IndexedDB                                   |
| Desktop                    | The app's own token | The default browser, back on the app's link | IndexedDB                                   |

`Accounts` is the toolkit's service, so pages use it as they always have:
`state`, `current`, `check`, `signIn`, `switchTo`, `signOut` and
`signOutAll`. The Layer also signs every guarded Effect RPC and HttpApi
call: the cookie and `expect-user` on the web, `authorization: Bearer` in
the apps. An app built without this plugin stays signed out and its
`signIn` says to update the app. What each platform does is in
[docs/platforms.md](./docs/platforms.md).

## Install

```sh
pnpm add @kestack/plugin-accounts @kestack/auth-toolkit @kestack/std-toolkit @kestack/web-platform @capacitor/core effect
```

- `@kestack/auth-toolkit`: `Accounts`, `browser()` and `device()`.
- `@kestack/std-toolkit`: the IndexedDB tables the accounts are kept in.
- `@kestack/web-platform`: finds where the page runs and the native plugin.
- `@capacitor/core`: reaches the native plugin in the apps.
- `effect`: the service and the Layer are Effect values.
- `@kestack/desktop-platform` and `electron` (optional): for the desktop half.

The Auth Worker lists the app in `apps`, as `App.Native` with the app's id as
its `scheme` and its pages' `origins`. On Android, `MainActivity` takes
`<app id>://signed-in` with an intent-filter.

## Exports

### `@kestack/plugin-accounts`

| Export            | What it does                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `Accounts`        | The auth toolkit's `Accounts`: who is signed in, and signing in, switching and signing out.                |
| `Accounts.layer`  | Provides it for where the page runs, from the Auth Worker's `url`, with the signing of every guarded call. |
| `sheetOver`       | The native sign-in window as the toolkit's `SignInSheet`, for a `device()` of your own.                    |
| `AccountsOptions` | What `Accounts.layer` takes: the Auth Worker's `url`.                                                      |

### `@kestack/plugin-accounts/desktop`

The desktop half. `kestack-desktop` finds it in the app's dependencies.

## Usage

### Provide it once

```ts
import { Accounts } from '@kestack/plugin-accounts';

const layer = Layer.mergeAll(Api.layer, Haptics.layer).pipe(
  Layer.provideMerge(Accounts.layer({ url: import.meta.env.VITE_AUTH_URL })),
);
```

`Api.layer` sits under it, so its HttpApi client signs each call.

### Sign in and see who is signed in

```ts
const accounts = yield * Accounts;
yield * accounts.signIn();
const state = yield * accounts.current;
if (state._tag === 'SignedIn') console.log(state.active.email);
```

### Call a guarded endpoint

```ts
const client = yield * HttpApiClient.make(MeApi, { baseUrl });
const me = yield * client.me.whoami();
```

The endpoint is `Authz.required` and its server lists the app in its Guard's `callers.apps`;
nothing in the call names a token.
