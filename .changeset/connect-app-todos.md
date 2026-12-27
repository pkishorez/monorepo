---
'@kestack/connect-app-todos': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

Todos asks before it deletes a todo, and a todo that could not be added opens the dialog again with what was written.

An AI can list, add, change and delete todos. A todo without a title is refused.

Todos says under its title when an update changes it, and About has the button that starts it.
