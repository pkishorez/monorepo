---
'@kestack/connect': patch
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
---

What the review of the Connect redesign found, fixed.

- ke-connect checks a Plugin's `CONNECT_TOKEN`, and a Plugin Server the token on each call, in time that does not depend on how much of it matches, as the router checks a Key.
- The Docker Runner drops every capability, allows no new privileges and makes the container's root read-only; only `/tmp` and the Instance's data folder at `/data` can be written.
- Signing an Account out of the App deletes what the App keeps for it on that device, its Plugins' data with it. Switching to another Account keeps it.
- The App is a PWA again: its service worker keeps the App Shell and the build's assets, so the App opens with no network and shows its saved copy. It never keeps an answer from `/rpc`, `/auth` or `/releases/`.
- Fake mode has a Network fake that takes the phone offline, apart from the Cloud fake that takes Connect Cloud down.
- The todos and bot Plugin UIs emit `Upped`, not `Up`.
- After an Instance is deleted, its Status Page goes back to its Computer from its logic, not from an effect in its view.
