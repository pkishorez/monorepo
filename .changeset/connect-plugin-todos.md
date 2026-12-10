---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer. Its UI shows every Computer that runs it in a sidebar and the to-dos of the one picked.

**Breaking**

- Its actions are `list_todos`, `add_todo`, `set_done`, `remove_todo`, `clear_done` (agents only) and `watch` (its UI only). `set_done` replaces the `complete_todo` and `reopen_todo` tools, and the `Watch`, `Add`, `SetDone`, `Remove` and `Assets` calls are gone.
- Its package has no `./api`, `./server` or `./ui` door: the build reads its folder.
- `pnpm dev` is gone, with the kit's `connect-plugin dev`.

**Minor**

- It is laid out as every Plugin is: `plugin.ts`, `actions.ts`, `tables.ts`, `server.ts`, `ui/`, `assets/` and `tests/`. Its `todos` table, every version of its record and its snapshot are unchanged.
- Agents can clear every done to-do with `clear_done`.
- Its server is a plain Layer over its table.
- Its UI adds, marks and removes to-dos on the Computer picked. It shows each Computer's to-dos live, and the last this device saw, read-only, for a Computer that is away.
- The to-dos are spacious rows with a round checkbox. Done to-dos fold under a Done line with their count. Swipe a to-do left, or press Delete, to remove it, and `N` focuses the composer.
- With one Computer, a to-do no longer stops the page from drawing: its swipe needed a gesture provider that only the list of several Computers gave.
