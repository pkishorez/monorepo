---
'@kestack/connect-plugin-bot': patch
---

The bot Plugin chats with Claude Code on one Computer, which may use the web and the Plugin MCPs picked for each chat, on any of the User's Computers, and nothing else: no files and no shell.

**Minor**

- Built on the plugin kit as todos is: `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree, its two tables in `db/`. The root, Bot, keeps every Chat and its Messages, and its Operations are the Plugin API, one line each; under it is one Chat child per Chat being answered, and Bot gives them two Capabilities, Chats, a reply's writes to the table, and Mcps, which picks can be used and why the others cannot. Its one service is the outside world, `agent`, with a `real/` on Claude Code and a `fake/`. Its doors are `./api`, `./server`, `./fake` and `./ui`, and it ships its title and `icon.svg`.
- Bot is Opening while it frees what a stop left running, keeping a cut-short reply as `cancelled`, then Open; when its table cannot be read it is Failed and the Plugin cannot run, saying why. A Send claims its Chat first, so a second one is refused as busy, and a stop or a delete ends the reply as `cancelled`.
- A Chat uses only the MCPs picked for it, Instance by Instance, which bot learns from the Directory: where each one is and the Key of its Computer.
- A Chat may search the web and read web pages through Claude Code's `WebSearch` and `WebFetch`: `Chat` has `web: { search, fetch }`, set by `Create` and `SetWeb`, both on unless turned off. The system prompt says to treat what it reads there as untrusted and to ask before an MCP changes anything once it has read the web.
- Chats and their Messages are kept in SQLite and each Chat's Claude session is remembered, so a Chat survives and resumes after a restart. The Plugin API is `Mcps`, `Chats`, `Messages`, `Create`, `Rename`, `Delete`, `Send`, `SetMcps`, `SetWeb` and `Cancel`, with `Chats` and `Messages` in std-toolkit's replica format.
- Its page is its own Kabuki tree, shipped in its Package and drawn by the App at `/plugins/bot`, each chat at its own URL: a sidebar of chats, a drawer that follows the finger on a phone and a column on a wide screen, and a Tools sheet with a Web group and the MCPs, the same when starting a chat. Picked, it opens the first chat its list shows.
- The thread is built on web-platform's Chat block: answers in Markdown, a pill for the User's message, a run of tool calls folded into one line, a web search or page read told as a sentence, and a quiet Copy. It keeps a sent message near the top instead of following the reply down.
- It keeps each Instance's chats and messages on the device in a std-toolkit Replica, which its root page Provides, so they show read-only, with their age, offline or while the Computer is away.
- It says each Instance's Status with the kit's `statusTone` and `statusLine`, as every screen of the App does.
- `./fake` streams a scripted Markdown reply, with a pretend web search when the Chat may search. Its agent is a Fake with knobs: `ReplyLong` and `ReplyShort` for a long answer after five searches, which a prompt with "long" in it no longer asks for, `Fail` and `Recover`, and `SlowDown` and `SpeedUp`. `fakes` and `fakeServerOver` put it in an App's FakeWorld.

**Patch**

- The thread never scrolls sideways: long words wrap, and a tool's name stays whole while the Instance it ran on is shortened.
- It runs on the newer ai-toolkit.
- It is released again: its Release Log has a Release with this server and page.
