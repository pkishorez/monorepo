# @kestack/capability-auth-session

Signs a native app in through the system's sign-in sheet: opens a URL in ASWebAuthenticationSession on iOS or a Custom Tab on Android and returns the callback URL it ends on.

## Big picture

Google refuses to sign anyone in inside an app's web view. A Capacitor app
whose pages are a live website still has to sign in somewhere Google
accepts: the operating system's sign-in sheet, which is a real browser.
This package is one Effect service, `AuthSession`, over one Capacitor
plugin. The app's page calls `open` with the URL that starts sign-in (the
Auth Worker) and its own URL scheme. When a page in the sheet redirects to
`<scheme>://signed-in?code=...`, the sheet closes and `open` succeeds with
that URL. The app then trades the code for a session, as it would after a
normal redirect.

iOS uses `ASWebAuthenticationSession`, which shares Safari's cookies, so a
person already signed in there taps once. Android uses a Custom Tab, and the
app's `MainActivity` catches the redirect through an intent-filter. A
browser has no such sheet and needs none: there the app signs in by leaving
the page and coming back, so `support` answers `available: false` and `open`
fails with `Unsupported`. Per-platform behaviour, setup and limits are in
[docs/platforms.md](./docs/platforms.md).

Unlike its siblings
[`@kestack/capability-background-download`](../background-download) and
[`@kestack/capability-background-sync`](../background-sync), it has no
`./worker` export: nothing here runs in a service worker or outlives the
page.

Every package in `capacitor/` has the same shape and rules:
[ADR 0018](../../docs/adr/0018-a-device-capability-is-one-effect-service-capacitor-picks-the-code.md)
says why, and [docs/capacitor-plugins.md](../../docs/capacitor-plugins.md)
shows the layout and how to add one.

## Install

```sh
pnpm add @kestack/capability-auth-session @capacitor/core effect
```

- `@capacitor/core`: `registerPlugin` picks the native or web implementation.
- `effect`: the service and its error are Effect values.

## Exports

### `@kestack/capability-auth-session`

| Export              | What it does                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `AuthSession`       | The sign-in sheet service: `support`, and `open`, which succeeds with the callback URL.      |
| `AuthSession.layer` | Provides the service over the Capacitor plugin.                                              |
| `AuthSessionError`  | The error `open` fails with: `reason` is `Cancelled`, `Unsupported` (a browser) or `Failed`. |

## Usage

### Sign in from a native app

The page asks whether there is a sheet. In the Android or iOS app it opens
the Auth Worker there and reads the code from the callback URL; in a
browser it leaves the page as usual.

```ts
import { AuthSession } from '@kestack/capability-auth-session';
import { Effect } from 'effect';

const scheme = 'app.kishore.hybrid';
const start = `https://auth.example.com/start?redirect=${scheme}://signed-in`;

const signIn = Effect.gen(function* () {
  const auth = yield* AuthSession;
  const { available } = yield* auth.support;
  if (!available) {
    location.href = start;
    return;
  }
  const callback = yield* auth.open(start, scheme);
  const code = new URL(callback).searchParams.get('code');
  // Trade the code for a session with the API.
  yield* Effect.log(`signed in with code ${code}`);
}).pipe(
  Effect.catchTag('AuthSessionError', (error) =>
    error.reason === 'Cancelled'
      ? Effect.log('sign-in closed')
      : Effect.fail(error),
  ),
);

Effect.runFork(signIn.pipe(Effect.provide(AuthSession.layer)));
```

- `open` succeeds once a page in the sheet goes to `<scheme>://...`; the
  sheet closes itself.
- Closing the sheet fails with `Cancelled`, which the app can ignore.
- One sheet at a time: a second `open` while one shows fails with `Failed`.
- Android needs an intent-filter on `MainActivity` for the scheme; iOS needs
  nothing. Both are in [docs/platforms.md](./docs/platforms.md).
