---
'@kestack/connect-cloud': patch
'@kestack/connect-sdk': patch
'@kestack/connect-app-todos': patch
---

Cloud's deploy publishes every App. The Alchemy Action `PublishApps` builds each `@kestack/connect-app-*`, skips a version already in R2, refuses one not higher than the latest or whose `needs` the latest Connect does not fit, and otherwise uploads `server.mjs`, `ui.mjs` and then `app.json`. A refusal publishes nothing. `dev:test` publishes through the same code. The catalog reads `app.json` with the shared manifest schema. The SDK's and Todos' READMEs say how an App is published.
