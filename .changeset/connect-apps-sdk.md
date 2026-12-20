---
'@kestack/connect-sdk': patch
'@kestack/connect-contracts': patch
'@kestack/connect-app-todos': patch
'@kestack/rpc-toolkit': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App. rpc-toolkit's WebSocket `route` and `client` take the key as an Effect too, read at each socket, so a key can change without a restart.
