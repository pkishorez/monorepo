---
'@kestack/auth-toolkit': patch
---

Sign-in now has two modes, real and fake. Phone apps can sign in, an app can show Google's button on its own screen, and the sign-in pages open offline.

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
