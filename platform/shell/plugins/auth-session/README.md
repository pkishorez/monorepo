# @kestack/plugin-auth-session

Signs an app's shell in through the system: opens a URL in ASWebAuthenticationSession on iOS, a Custom Tab on Android or the system browser on desktop, and returns the callback URL it ends on.

## Big picture

Google refuses to sign anyone in inside an app's web view. A Capacitor app
whose pages are a live website still has to sign in somewhere Google
accepts: the operating system's sign-in sheet, which is a real browser.
This package is one Effect service, `AuthSession`, over one plugin
contract. The app's page calls `open` with the URL that starts sign-in (the
Auth Worker) and its own URL scheme. When a page in the sheet redirects to
`<scheme>://signed-in?code=...`, the sheet closes and `open` succeeds with
that URL. The app then trades the code for a session, as it would after a
normal redirect.

iOS uses `ASWebAuthenticationSession`, which shares Safari's cookies, so a
person already signed in there taps once. Android uses a Custom Tab, and the
app's `MainActivity` catches the redirect through an intent-filter. The
desktop app opens the person's default browser, and the operating system
hands the redirect back to the running app, which the desktop shell
registers for its scheme. A
browser has no such sheet and needs none: there the app signs in by leaving
the page and coming back. `support` says which: a `Sheet`, which carries
`open`, or `Unavailable` and why, so `open` cannot be called where there is
no sheet. Per-platform behaviour, setup and limits are in
[docs/platforms.md](./docs/platforms.md).

Unlike its siblings
[`@kestack/plugin-background-download`](../background-download) and
[`@kestack/plugin-background-sync`](../background-sync), it has no
`./worker` export: nothing here runs in a service worker or outlives the
page. Its `./desktop` door is the desktop version, which the desktop shell
runs.

Every package in `platform/shell/plugins/` has the same shape and rules:
[ADR 0018](../../../../docs/adr/0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md)
says why, and [docs/plugins.md](../../../../docs/plugins.md)
shows the layout and how to add one.
How this one is split, and where a change goes, is in
[docs/story.md](./docs/story.md).

## Install

```sh
pnpm add @kestack/plugin-auth-session @kestack/web-platform @kestack/auth-toolkit @capacitor/core effect
```

- `@capacitor/core`: runs the native version on iOS and Android, and the
  web version's plugin class.
- `@kestack/web-platform`: `plugin()` picks the version for where the page
  runs.
- `@kestack/auth-toolkit`: `accounts` is its `browser()` with the sheet wired in.
- `@kestack/desktop-shell` and `electron` (optional): for the desktop half.
- `effect`: the service and its error are Effect values.

## Exports

### `@kestack/plugin-auth-session`

| Export                         | What it does                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `AuthSession`                  | The sign-in sheet service: `support`, a `Sheet` whose `open` succeeds with the callback URL, or `Unavailable`.        |
| `AuthSession.layer`            | Provides the service over the plugin for where the page runs.                                                         |
| `AuthSession.signInSheet`      | The service in the shape of auth-toolkit's `SignInSheet`, for a scheme.                                               |
| `accounts`                     | auth-toolkit's Accounts that sign in through the sheet inside any shell: the one Layer an app provides.               |
| `AuthSessionError`             | The error `open` fails with: `reason` is `Cancelled` or `Failed`.                                                     |
| `AuthSessionSupport`           | The type of `support`: `Sheet` (with `via` and `open`) or `NoSheet`, `Unavailable` for `Browser` or `AppLacksPlugin`. |
| `Sheet`, `NoSheet`, `SheetVia` | The variants of `AuthSessionSupport`, and the system sheet each shell uses.                                           |

### `@kestack/plugin-auth-session/desktop`

| Export    | What it does                                                                    |
| --------- | ------------------------------------------------------------------------------- |
| `default` | The desktop version, run by the desktop shell: the system browser as the sheet. |

## Usage

### Sign in on every platform

An app provides one Layer. In a browser sign-in leaves the page as usual;
inside any shell it goes through the sheet and completes in place.

```ts
import { accounts } from '@kestack/plugin-auth-session';
import shell from '../../shell.config.ts';

const layer = Layer.mergeAll(
  Api.layer,
  accounts({ url: import.meta.env.VITE_AUTH_URL, shell }),
);
```

- `shell.id` is the scheme the sheet ends on; the Auth Worker lists it in `nativeSchemes`.
- Under it is auth-toolkit's `browser({ url, sheet })`, with `AuthSession.signInSheet(shell.id)`.

### Use the sheet directly

The page asks what sign-in can do here. In the apps it gets a `Sheet`,
opens the Auth Worker in it and reads the code from the callback URL; in a
browser it gets `Unavailable` and leaves the page as usual.

```ts
import { AuthSession } from '@kestack/plugin-auth-session';
import { Effect } from 'effect';

const scheme = 'app.kishore.hybrid';
const start = `https://auth.example.com/start?redirect=${scheme}://signed-in`;

const signIn = Effect.gen(function* () {
  const support = yield* (yield* AuthSession).support;
  if (support._tag === 'Unavailable') {
    location.href = start; // support.reason: 'Browser' or 'AppLacksPlugin'
    return;
  }
  const callback = yield* support.open(start, scheme);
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
