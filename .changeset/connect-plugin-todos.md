---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer, with a Plugin API for its screens and a Plugin MCP for agents. It is the smallest Plugin, and the one to copy.

**Minor**

- Built on the plugin kit: `src/plugin.ts` defines it, and `src/server/` serves it in the Kabuki server shape, its table in `db/` and its to-dos in the `Todos` service under `services/`, which the API and the MCP tools both call. Its doors are `./api`, `./server` and `./ui`, and it ships its title and `icon.svg`. Its to-dos live in SQLite under `ke-connect` and in IndexedDB when it runs in a tab in fake mode.
- The Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools (`list_todos`, `add_todo`, `complete_todo`, `reopen_todo`, `remove_todo`) act on the same to-dos, so a change from either reaches every open `Watch`.
- Its page is its own Kabuki tree, made with `PluginUi.define` and `PluginUi.tree` and shipped in its Package, which the App draws at `/plugins/todos`: the panel lists every Computer and its todos Instances, and `/plugins/todos?at=/<computer>/<name>` is one Instance's to-dos. Picked, it opens its first Instance in place of its empty root.
- It keeps each Instance's to-dos on the device in a std-toolkit Replica. Offline, or while the Computer or the Instance is away, it shows that copy with its age and turns writes off with the reason; a copy goes only when a live list of Instances no longer has it.
- A to-do is removed with a swipe, and the images and videos in the Instance's assets folder show below the list.

**Patch**

- The Instance picker says a Computer is offline only while the phone itself is online; offline it shows each Instance's last Status, and the pick is kept with the Account last signed in.
