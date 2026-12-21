---
'@kestack/rpc-toolkit': patch
'@kestack/connect-sdk': patch
'@kestack/connect-contracts': patch
'@kestack/connect-cloud': patch
'@kestack/connect-server': patch
'@kestack/connect-ui': patch
---

An App server serves with the key of the first `Setup` it is sent, one per start, and rpc-toolkit's `route` takes its key as a string again. `WantedApps` gives each App's `needs` and where to get its `app.json` and `server.mjs`, each with its SHA-256, and the Connect server downloads both. The Connect UI reads Computers, the Catalog and the User's choice from Cloud on one 5-second timer.
