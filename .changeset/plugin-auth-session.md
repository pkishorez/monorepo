---
'@kestack/plugin-auth-session': patch
---

New: signs an app's shell in through the system. `AuthSession` opens a URL in the sign-in sheet on iOS, a Custom Tab on Android or the system browser on desktop, and gives back the callback URL. In a browser its `support` is `Unavailable`, with the reason.
