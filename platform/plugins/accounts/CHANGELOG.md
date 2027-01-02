# @kestack/plugin-accounts

## 1.0.1

### Patch Changes

- [`eda6148`](https://github.com/pkishorez/monorepo/commit/eda6148e102907128d1f3788ebdcfcbab0d6e658) Thanks [@pkishorez](https://github.com/pkishorez)! - **Minor**

  - A new plugin: `Accounts.layer({ url })` gives the auth toolkit's `Accounts` for where the page runs, and signs every guarded RPC and HttpApi call. On the web it is the Auth Worker's cookie. In the iOS, Android and desktop apps it is a token of the app's own, signed in through the system's window.
  - It takes the place of `@kestack/plugin-auth-session`. An app built without it stays signed out and says to update.

- Updated dependencies [[`c169ba4`](https://github.com/pkishorez/monorepo/commit/c169ba46aaac8523e62da9b9b56c1fe67c904ca1), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb), [`b914eef`](https://github.com/pkishorez/monorepo/commit/b914eef93eb0052fd51d4f5aeb09c797e6b65b4a), [`13e157d`](https://github.com/pkishorez/monorepo/commit/13e157df48dc6ea3da39fdaf4dd0bdf4ac447fdb)]:
  - @kestack/auth-toolkit@0.0.9
  - @kestack/desktop-platform@0.0.9
  - @kestack/std-toolkit@0.0.9
  - @kestack/web-platform@0.0.9
