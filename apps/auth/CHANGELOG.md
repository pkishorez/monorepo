# auth-worker

## 0.0.1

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

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - This is the one Auth Worker every kestack app signs in through. It deploys from this monorepo to auth.kishore.app and runs locally at auth.kishore.computer.

  **Minor**

  - A new app deploys auth-toolkit's Auth Worker. It moved from `pkishorez/mine` with its Alchemy Stack, Stage and resource names unchanged, so its D1 database and secret carry over.
  - The `ADMIT` secret sets who may sign in.
  - `pnpm -F auth-worker dev` runs one local Auth Worker for every worktree. It serves its pages from auth-toolkit's source, with no build first.

  **Patch**

  - Under `alchemy dev`, Vite's own CORS is off. A preflight from an app such as Connect now reaches the Auth Worker, which trusts it, instead of being refused by Vite.
  - The Connect app signs in through the system's sheet: `app.kishore.connect` is among the native schemes, beside Hybrid's.

- Updated dependencies [[`2c5882e`](https://github.com/pkishorez/monorepo/commit/2c5882e4ea195c5078a37b23d11893d3389550b9), [`88e5b16`](https://github.com/pkishorez/monorepo/commit/88e5b16685ccb2024675724e013cf73d568569c2), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
