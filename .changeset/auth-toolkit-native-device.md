---
'@kestack/auth-toolkit': patch
'auth-worker': patch
---

A native app that serves its own pages signs in as a Device through the Sign-in Sheet. `device({ sheet })` takes the same `SignInSheet` as `browser({ sheet })` and redeems the sheet's code with `as: "device"` for a Sign-in token, completing in place. The Auth Worker's new `deviceOrigins` lets those pages' origins call `/get-session`, `/sign-out` and `/native/redeem` through CORS, without credentials. See ADR 0026.

The auth worker lets `capacitor://localhost` and `https://localhost` in as Device origins.
