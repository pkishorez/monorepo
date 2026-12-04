---
'@kestack/auth-toolkit': patch
---

Two modes only, real and fake, with Test Users gone and one Sign-in fake in their place. A Browser app can sign in with Google from its own screen, and Google's own button is one component.

**Breaking**

- The `kestack-fake-auth` export condition is gone: `server`, `client/browser` and `client/device` always give the real ones. An app picks the Sign-in fake from `@kestack/auth-toolkit/fake` itself, in fake mode only.
- Test Users are removed: `testUsers` on `authWorker`, `auth.rpc`, `auth.http`, `authAs` and `verify`; `test` on the Principal and the Account; `signIn({ test })`; `TestSignInRefused` and `TestSignInUnsupported`; the Login Screen's test form. The Guard and `admit` no longer treat `.test` emails specially. Sign in a fake User through `/fake` instead.
- `/fake`: `fakeChooser` and `fakeAccountsTable` are gone, and `fakeAccounts` takes only `{ choose }`: fake Accounts live in the Sign-in fake. A choice outside `kestack.test` signs nobody in.
- `/fake` needs `@kestack/kabuki`, now an optional peer dependency.
- The mark every fake carries for the Web Platform's production check is now `kestack-fake`.
- `AccountsState.SignedOut` carries `accounts`, those still signed in here with none active. Code that builds the state writes `AccountsState.SignedOut({ accounts: [] })`.
- Peer `effect` is now `^4.1.5`, and `alchemy` and `@alchemy.run/cloudflare` are `2.0.0-beta.87`.
- `deviceAccountsTable` and `browserAccountsTable` are made StdTables, after std-toolkit's ADR 0009. Store them with a binding: `SQLite.bind(deviceAccountsTable, { database, mode })` gives the `layer` for `device({ storage })` and the `setup` to run first; `IDB.bind` and `Memory.bind` likewise.

**Minor**

- `signIn({ provider: 'google', returnTo })` on `browser()` leaves for Google at once, without the Login Screen, and comes back to `returnTo`. One that fails lands on the Login Screen, which says why.
- `browser({ returnTo })`: where a sign-in that names no `returnTo` comes back to. `browser({ maxAccounts })`, 5 unless given: a `provider` sign-in past it fails with `AccountLimitReached`.
- `rememberedAccounts`, `makeCache` and the `CacheStorage` type, from `client/browser`: the Accounts the `cache` remembers as last signed in, without tokens.
- `GoogleButton`, from the new `@kestack/auth-toolkit/google-button`: Google's own sign-in button with Google's words only, and a `light`, `dark` or `auto` theme. `auto` is dark under `.dark`, `data-theme="dark"` or `data-ui-theme="dark"`.
- `signIn({ cache })` from `/fake`: the Sign-in fake for a Fake World, with the controls `SignInAs`, `Cancel` and `EndSignIn`, whose Layer gives the browser's `Accounts` and signing.
- `fakeSignIn(email, id)` and `fakeSigning(signIn)` from `/fake`: a device on a Sign-in of its own, every call signed as that device, to put behind `fakeGuard.rpc({ as })`.
- `makeAuthWorker` from `/worker` pairs the Auth Worker with a pages app of its own.

**Patch**

- The Login Screen and the Device Screen draw Google's own button. It says only Google's words, and the line above it names the account.
- When no Account is active, the Accounts still signed in count toward `maxAccounts`, and no other Account becomes active on its own: the User picks one, and `switchTo` makes it active.
- Each fake Control says what it does in its payload's `description`, so DevTools shows it.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.
