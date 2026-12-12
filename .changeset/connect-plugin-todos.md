---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer.

- Its actions are `list_todos`, `add_todo`, `set_done`, `remove_todo`, `clear_done` (agents only) and `watch` (its UI only). `set_done` replaces the `complete_todo` and `reopen_todo` tools.
- It is laid out as every Plugin is: `plugin.ts`, `actions.ts`, `tables.ts`, `server.ts`, `ui/`, `assets/` and `tests/`, built by `ke-connect build`. Its `todos` table and every version of its record are unchanged, so the to-dos already on a Computer still load.
- Its UI adds, marks and removes to-dos on the Computer picked, from a list of every Computer that runs it. It keeps each Computer's to-dos on this device, so a reload offline still shows them and the Computers, read-only. Each change shows at once and goes back, with why, if the Computer refuses it. The Computer picked is remembered per account on this device.
- To-dos are rows with a round checkbox; done ones fold under a Done line with their count. Swipe a to-do left, or press Delete, to remove it, and `N` focuses the composer.
- The Computer it shows is named under its title, which opens the list of them. While that Computer is away the list stays, read-only, and a change it did not take says so on its own row, with Try again.
