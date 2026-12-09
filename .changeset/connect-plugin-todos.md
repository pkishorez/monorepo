---
'@kestack/connect-plugin-todos': patch
---

The todos Plugin keeps a short list of to-dos on each Computer, and its page shows the to-dos of every Computer in one list.

**Breaking**

- Its page is its own site, `todos-plugin.<zone>`, opened by Connect's page runtime. It is no longer drawn in the App, and has no nested panel and no page per Instance.

**Minor**

- It is back, on the new Plugin model. Its server and Contract work as before: the Plugin API (`Watch`, `Add`, `SetDone`, `Remove`, `Assets`) and the MCP tools act on the same to-dos.
- Its page shows one list of every to-do on every Computer that runs it, each labeled with its Computer, and the Instance's name beside another of the same Computer.
- Pick the Computer a new to-do goes to. With one reachable, it goes there.
- The to-dos are kept on the device. While a Computer is away, its to-dos stay in the list, read-only, under a banner that names it. Offline, the whole list is read-only.
- Done to-dos sit under Done. Swipe a to-do, or press Delete, to remove it.
- It uses no other Plugin: its Contract says `uses: []`.
- `pnpm dev` opens its page in fake mode on three fake Computers.
