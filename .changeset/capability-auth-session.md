---
'@kestack/capability-auth-session': patch
---

A new package: sign-in through the system's sign-in sheet in a Capacitor app. The `AuthSession` Effect service opens a URL in `ASWebAuthenticationSession` on iOS or a Custom Tab on Android and succeeds with the callback URL the sheet ends on. Closing the sheet fails with `Cancelled`. In a browser `support` answers `available: false` and `open` fails with `Unsupported`.
