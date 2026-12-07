---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer. It has a Plugin API for its screens and a Plugin MCP for agents. It is the smallest Plugin, and the one to copy.

**Minor**

- It is built on the plugin kit. `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree of one Actor, the `TodoList`, over its table in `db/`.
- Its Operations are the Contract. Each API call and MCP tool is one line onto one of them, using `Plugin.answer`.
- It needs nothing but its host's table, so it has no services and no `./fake` door.
- Its doors are `./api`, `./server` and `./ui`. It ships its title and `icon.svg`.
- Its to-dos live in SQLite under `ke-connect`, and in IndexedDB when it runs in a tab in fake mode.
- `TodoList` is Opening until it has read its to-dos from the table. Then it is Open.
- When the table cannot be read, `TodoList` is Failed with why, and every call fails with that reason.
- Each change is written to the table first, so a restart opens on the same list.
- The Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools (`list_todos`, `add_todo`, `complete_todo`, `reopen_todo`, `remove_todo`) act on the same to-dos.
- A change from either the API or MCP reaches every open `Watch`.
- Its page is its own Kabuki tree, made with `PluginUi.define` and `PluginUi.tree` and shipped in its Package. The App draws it at `/plugins/todos`.
- The panel lists every Computer and its todos Instances.
- `/plugins/todos?at=/<computer>/<name>` shows one Instance's to-dos.
- When picked, it opens its first Instance instead of its empty root.
- It keeps each Instance's to-dos on the device in a std-toolkit Replica, which its root page Provides.
- Offline, or while the Computer or the Instance is away, it shows that copy with its age. Writes are turned off, with the reason.
- A stored copy is removed only when a live list of Instances no longer has that Instance.
- Swipe a to-do to remove it.
- The images and videos in the Instance's assets folder show below the list.

**Patch**

- The Instance picker says a Computer is offline only while the phone itself is online.
- Offline, the Instance picker shows each Instance's last Status.
- The picked Instance is kept with the Account last signed in.
- It is released again: its Release Log has a Release with this server and page.
