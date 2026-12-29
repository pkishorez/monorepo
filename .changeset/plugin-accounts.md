---
'@kestack/plugin-accounts': patch
---

**Minor**

- A new plugin: `Accounts.layer({ url })` gives the auth toolkit's `Accounts` for where the page runs, and signs every guarded RPC and HttpApi call. On the web it is the Auth Worker's cookie. In the iOS, Android and desktop apps it is a token of the app's own, signed in through the system's window.
- It takes the place of `@kestack/plugin-auth-session`. An app built without it stays signed out and says to update.
