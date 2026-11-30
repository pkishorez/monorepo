---
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
---

todos and bot are rebuilt on the plugin kit: `src/plugin.ts` defines each
Plugin and `src/server.ts` serves it, its own logic sits in one folder, and
the doors are `./api`, `./server` and `./ui` (and `./fake` for bot). Their
UIs pick among Instances rather than Computers. bot keeps its Chats and
their Messages in SQLite, so they survive a restart, and its Plugin API
renames and deletes a Chat and picks MCPs by Instance.
