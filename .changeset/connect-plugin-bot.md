---
'@kestack/connect-plugin-bot': patch
---

The bot Plugin chats with Claude Code on one Computer. Each chat can use the web and the Plugin MCPs picked for it, on any of the User's Computers, and nothing else: no files and no shell.

**Minor**

- It is built on the plugin kit, like todos. `src/contract/index.ts` defines it, and `src/server/` serves it as a Kabuki tree, with its two tables in `db/`.
- The root, Bot, keeps every Chat and its Messages. Its Operations are the Plugin API, one line each.
- Under Bot is one Chat child per Chat being answered.
- Bot gives its children two Capabilities: Chats, for a reply's writes to the table, and Mcps, for which picks can be used and why the others cannot.
- Its one service is the outside world, `agent`, with a `real/` on Claude Code and a `fake/`.
- Its doors are `./api`, `./server`, `./fake` and `./ui`. It ships its title and `icon.svg`.
- Bot is Opening while it frees what a stop left running. A reply cut short is kept as `cancelled`. Then Bot is Open.
- When its table cannot be read, Bot is Failed and the Plugin cannot run. It says why.
- A Send claims its Chat first, so a second Send is refused as busy.
- A stop or a delete ends the reply as `cancelled`.
- A Chat uses only the MCPs picked for it, Instance by Instance.
- bot learns from the Directory where each MCP is and the Key of its Computer.
- A Chat may search the web and read web pages through Claude Code's `WebSearch` and `WebFetch`.
- `Chat` has `web: { search, fetch }`, set by `Create` and `SetWeb`. Both are on unless turned off.
- The system prompt says to treat what it reads on the web as untrusted.
- Once it has read the web, the system prompt says to ask before an MCP changes anything.
- Chats and their Messages are kept in SQLite, and each Chat's Claude session is remembered. A Chat survives a restart and resumes.
- The Plugin API is `Mcps`, `Chats`, `Messages`, `Create`, `Rename`, `Delete`, `Send`, `SetMcps`, `SetWeb` and `Cancel`.
- `Chats` and `Messages` use std-toolkit's replica format.
- Its page is its own Kabuki tree, shipped in its Package. The App draws it at `/plugins/bot`, with each chat at its own URL.
- The page has a sidebar of chats. On a phone it is a drawer that follows your finger. On a wide screen it is a column.
- A Tools sheet has a Web group and the MCPs. It looks the same when starting a chat.
- When picked, it opens the first chat in its list.
- The thread is built on web-platform's Chat block.
- Answers show in Markdown, and the User's message shows as a pill.
- A run of tool calls folds into one line. A web search or page read is told as a sentence.
- Each answer has a quiet Copy button.
- A sent message stays near the top, instead of the view following the reply down.
- It keeps each Instance's chats and messages on the device in a std-toolkit Replica, which its root page Provides.
- Offline, or while the Computer is away, those chats show read-only, with their age.
- It shows each Instance's Status with the kit's `statusTone` and `statusLine`, like every screen of the App.
- `./fake` streams a scripted Markdown reply. When the Chat may search, it adds a pretend web search.
- The fake agent is a Fake with knobs.
- `ReplyLong` and `ReplyShort` switch to a long answer after five searches and back. A prompt with "long" in it no longer asks for this.
- `Fail` and `Recover` make replies fail and work again.
- `SlowDown` and `SpeedUp` change the reply speed.
- `fakes` and `fakeServerOver` put the fake agent in an App's FakeWorld.

**Patch**

- The thread never scrolls sideways. Long words wrap.
- A tool's name stays whole, while the name of the Instance it ran on is shortened.
- It runs on the newer ai-toolkit.
- It is released again: its Release Log has a Release with this server and page.
