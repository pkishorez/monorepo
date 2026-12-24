# @kestack/plugin-accounts

## 1.0.1

### Patch Changes

- [`eda6148`](https://github.com/pkishorez/monorepo/commit/eda6148e102907128d1f3788ebdcfcbab0d6e658) Thanks [@pkishorez](https://github.com/pkishorez)! - A new plugin, at 1.0.0, in place of the parked `@kestack/plugin-auth-session`: `Accounts.layer({ url })` gives the auth toolkit's `Accounts` for where the page runs, and signs every guarded RPC and HttpApi call. On the web it is the Auth Worker's cookie, the page leaving to sign in. In the iOS, Android and desktop apps it is a token of the app's own, kept in IndexedDB, signed in through the system's window: `ASWebAuthenticationSession`, a Custom Tab or the default browser. An app built without it stays signed out and says to update.

  A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`b81f440`](https://github.com/pkishorez/monorepo/commit/b81f4401055ae86e1bb510abfbca594f87669c36), [`e942cb8`](https://github.com/pkishorez/monorepo/commit/e942cb826948e84c71efc2956154078c6863da8e), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/desktop-platform@0.0.3
  - @kestack/web-platform@0.0.9
  - @kestack/std-toolkit@0.0.9
