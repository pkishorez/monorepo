---
'@kestack/auth-toolkit': patch
---

Auth now has two modes only, real and fake. Test Users are gone, replaced by one Sign-in fake. A Browser app can sign in with Google from its own screen, and Google's own button is now one component.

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
- Pass `fakeAccounts` only `{ choose }`. A choice that is no email signs nobody in.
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
- The Sign-in fake signs in any email as itself, and a bare name such as `ada` as `ada@kestack.test`. Its User's id still comes from the email alone, so a fake token never carries a real User's id.
- `makeAuthWorker` from `/worker` pairs the Auth Worker with a pages app of its own.

**Patch**

- The Login Screen and the Device Screen show Google's own button. It uses only Google's wording, and the line above it names the account.
- When no Account is active, the Accounts still signed in count toward `maxAccounts`.
- When no Account is active, no other Account becomes active on its own. The User picks one, and `switchTo` makes it active.
- Each fake Control describes what it does in its payload's `description`, so DevTools shows it.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.
