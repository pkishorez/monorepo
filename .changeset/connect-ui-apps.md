---
'@kestack/connect-ui': patch
'@kestack/connect-sdk': patch
'@kestack/connect-app-todos': patch
'@kestack/connect-cloud': patch
---

The Connect UI shows Apps. An Apps tab lists every App Cloud offers, with a switch for each Computer and one for Computers added later; a change is kept by Cloud and each online Computer is told to check. An App opens on a chosen Computer in a sandboxed frame that may only run scripts, and talks to the page through `connect-ui/for-app-ui`: `About`, its own server's address and key (never the Computer's), and haptics. Each Computer shows its Apps' status, and lets you delete what an App left behind. The SDK's `NEEDS` moves to `./contract` so a browser may read it, and `AppUi` takes the sockets to open its server with. Cloud's memory bucket gives its body as a `Response` stream, so it works in jsdom too.
