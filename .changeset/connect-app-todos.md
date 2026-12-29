---
'@kestack/connect-app-todos': patch
---

Apps in Connect. `@kestack/connect-sdk` is the one package an App uses: `defineAppServer` and `defineAppUi`, the `connect-app build` command that writes `dist/app.json`, `server.mjs` and `ui.mjs`, and helpers for a live list. Connect's contracts gain `connect-server/for-app-server` and `connect-ui/for-app-ui`. Todos is the first App.

An App's id can never name a folder outside it: every part refuses any id but lowercase letters, digits and dashes.

Todos asks before it deletes a todo, and a todo that could not be added opens the dialog again with what was written.

An AI can list, add, change and delete todos. A todo without a title is refused.

Todos says under its title when an update changes it. About says whether it is up to date and when it was released, with a button to check for an update or to start it.

Todos has the same column as Library and Connect, with its title, its button and its list on the same edges. Adding a todo has its button at the top, as in Library, an empty list offers to add the first one, and a page with no Computer says how to get one.

Added from a folder, it can stop a build of its own.

The Assistant shows todos as cards. Pressing one opens Todos on it, marked and in view.
