---
'@kestack/plugin-accounts': patch
---

A new plugin, at 1.0.0, in place of the parked `@kestack/plugin-auth-session`: `Accounts.layer({ url })` gives the auth toolkit's `Accounts` for where the page runs, and signs every guarded RPC and HttpApi call. On the web it is the Auth Worker's cookie, the page leaving to sign in. In the iOS, Android and desktop apps it is a token of the app's own, kept in IndexedDB, signed in through the system's window: `ASWebAuthenticationSession`, a Custom Tab or the default browser. An app built without it stays signed out and says to update.

A package whose RPCs use `Authz.required` builds its type declarations: `@kestack/auth-toolkit` exports `User`, and `@kestack/rpc-toolkit/rpc` exports `MiddlewareTag`. `Accounts.layer` looks at the platform only when its Layer is built, so an app that draws its pages at build time builds.
