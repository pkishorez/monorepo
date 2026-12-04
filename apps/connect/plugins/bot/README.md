# @kestack/connect-plugin-bot

The bot Plugin: chats with Claude Code on a Computer, which may use the MCPs of every Plugin on every Computer of the User

## Big picture

A chat with Claude Code that runs on one of the User's Computers and can use
nothing but the web, through Claude Code's WebSearch and WebFetch, and the
Plugin MCPs the User picks for it, Instance by Instance, on any of their
Computers. Each chat turns either web tool off on its own; a new chat has
both on. It is laid out as
[todos](../todos/README.md#lay-out-a-plugin-like-this-one) is, and is the
Plugin that reads the Directory: it learns from it which Instances have an
MCP, where each one is, and the key of its Computer. What a Plugin, an
Instance, the Directory and a Chat are is in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0013 (fake mode fakes only a
Plugin's Edges), 0020 and 0022.

It tells one story as two Kabuki trees with the same nouns
([ADR 0035](../../docs/adr/0035-a-plugin-tells-one-story-as-two-kabuki-trees.md)).
The server's tree, in `src/server/actor-bot/`, is the **Bot**: it keeps
every Chat and its Messages in the `bot` Std Table, through `Plugin.table`,
so they survive a restart, and its Operations are the Plugin API, which
`serve.ts` maps one line each. It is a gate: while **Opening** it frees what
a stop left running, keeping a cut-short reply as `cancelled`, and only once
**Open** does it answer; when the table cannot be read it is **Failed**,
every Operation fails with why, and the Plugin's Status says so. It reads the Directory as its data, and gives what
is below it two Capabilities: **Chats**, a reply's writes to the table, and
**Mcps**, the url and key of each pick that can be used, once the first
Directory has come, and why each other pick cannot. Each Chat sent a
prompt is one **Chat** child, keyed by the chat, for as long as it is
answered; a Send claims the Chat first, so a second is refused as busy, and
a stop or a delete turns its reply into a stop that writes it `cancelled`.

The one service is the outside world, `services/agent`: its `real/` runs
Claude Code through `@kestack/ai-toolkit/harness/claude` and remembers each
Chat's Claude session in the `claude` Std Table, so a Chat resumes after a
restart; its `fake/` is a Fake with knobs, which streams a scripted markdown
reply with a pretend web search when the Chat may search, and calls
nothing. Its controls are `ReplyLong` and `ReplyShort` (a long answer after
five searches, to see how the thread draws one), `Fail` and `Recover`, and
`SlowDown` and `SpeedUp`. `index.ts` serves on the real agent and `fake.ts`,
the `./fake` door, on the fake one at its defaults. Why the web is open to
the bot, and what it risks, is
[ADR 0026](../../docs/adr/0026-a-bot-chat-may-use-the-web.md).

The page's tree, in `src/ui/actor-bot/`, uses the same nouns: the **Bot**
page Provides a std-toolkit Replica per bot Instance, which keeps the Chats
and Messages on the device, so offline, or while the Computer or the
Instance is away, they still show, read-only, with their age; **Chats**
lists them in the nested panel, **NewChat** sets one up, and a **Chat** is
its own page. It needs `ConnectUiHost` and a `Store` from the App. `Chats`
and `Messages` answer in the std-toolkit replica format, synced with
`oldToNew({ subscribe })`: every Entity changed after the one given as one
batch (empty when there is none), then one batch per change, a deleted one
as its tombstone. A reply is one assistant Message, `streaming`, then
`done`, `failed` or `cancelled`. `ke-connect` runs the Package's
`server.mjs`; Claude Code must be installed and signed in on that Computer.

## Exports

### `./api`

| Export         | What it does                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `BotPlugin`    | The Plugin Contract: its name, what it is about, and its API; it has no MCP of its own.                                   |
| `BotApi`       | The Plugin API: `Mcps`, `Chats`, `Messages`, `Create`, `Rename`, `Delete`, `Send`, `SetMcps`, `SetWeb` and `Cancel`.      |
| `Chat`         | One Chat: its title, picked MCPs, web tools, whether it is idle, running or failed, why it failed, and its last activity. |
| `ChatState`    | `idle`, `running` or `failed`.                                                                                            |
| `Message`      | One Message of a Chat: the User's, or the reply, with its parts and its state.                                            |
| `MessageState` | `streaming`, `done`, `failed` or `cancelled`.                                                                             |
| `Part`         | A piece of a Message: some text, or one tool call with its Instance, input and output.                                    |
| `TextPart`     | A Part of text.                                                                                                           |
| `ToolPart`     | A Part that is one tool call.                                                                                             |
| `Mcp`          | One Instance's MCP the User may pick: its Computer, Plugin and Instance, what it does, and why it cannot be used.         |
| `McpPick`      | A picked MCP: a Computer id, a Plugin and an Instance name.                                                               |
| `WebTools`     | Whether a Chat may search the web (`search`) and read web pages (`fetch`).                                                |
| `WEB_ON`       | Both web tools on: what a new Chat, and one stored before Chats had web tools, gets.                                      |
| `Prompt`       | What the User sends: trimmed, one to 20,000 characters.                                                                   |
| `PROMPT_MAX`   | The longest a prompt may be, 20,000.                                                                                      |
| `Title`        | A Chat's title as the User renames it: trimmed, one to 200 characters.                                                    |
| `TITLE_MAX`    | The longest a title may be, 200.                                                                                          |
| `ChatNotFound` | The error for a Chat the Instance does not have, or has deleted.                                                          |
| `ChatBusy`     | The error for a Send while the Chat is still replying.                                                                    |
| `mcpLabel`     | How the bot names an Instance's MCP: its Plugin, with `/<instance>` after it for an Instance other than `default`.        |

### `./server`

| Export    | What it does                                   |
| --------- | ---------------------------------------------- |
| `default` | The Plugin Server on Claude Code, for `serve`. |

### `./fake`

| Export           | What it does                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fakeAgent`      | The Agent with no Claude, its knobs at their defaults: a short scripted markdown reply, word by word, a pretend web search when the Chat may search, and one pretend call to a picked MCP. |
| `fakeServer`     | The Plugin Server on `fakeAgent`, for `inTab` in fake mode and for tests.                                                                                                                  |
| `fakes`          | The Fake `bot.agent`, for an App's `FakeWorld`: its knobs `ReplyLong`, `ReplyShort`, `Fail`, `Recover`, `SlowDown` and `SpeedUp`.                                                          |
| `fakeServerOver` | The Plugin Server over the Agent a Layer gives, such as one built from `fakes` in an App's `FakeWorld`.                                                                                    |

### `./ui`

The Plugin UI, a page ([src/ui/page.tsx](src/ui/page.tsx)) the App
loads by its Release's hash and draws at `/plugins/bot`, each chat at
`?at=/<computer>/<instance>/<chat>`.

| Export    | What it does                                                                             |
| --------- | ---------------------------------------------------------------------------------------- |
| `default` | `PluginUi.define` over `PluginUi.tree`: the chats in the nested panel, a chat as a page. |

## Usage

### Chat over the Plugin API, and find the Chat again after a restart

The server runs on its address against a fake Host API, on the fake agent,
and keeps its Chats in `PLUGIN_DATA`. Trimmed from
`src/server/tests/server.test.ts`.

```ts
await live(
  Effect.gen(function* () {
    const { bot } = yield* botAt(data);
    yield* bot.Create({
      id: 'one',
      mcps: [{ computer: 'bob', plugin: 'todos', instance: 'work' }],
      web: WEB_ON,
    });
    yield* bot.SetWeb({ chat: 'one', web: { search: false, fetch: true } });
    yield* bot.Send({ chat: 'one', id: 'm1', text: 'Plan my week' });
    yield* replied(bot, 'one');
  }),
);
const after = await live(
  Effect.gen(function* () {
    const { bot } = yield* botAt(data);
    return {
      chats: yield* firstOf(bot.Chats({ '>': null })),
      messages: yield* firstOf(bot.Messages({ chat: 'one', '>': null })),
    };
  }),
);
```

- `Send` answers with the User's Message at once; the reply streams on
  `Messages`, one batch per change. The first Send titles a Chat still
  called "New chat"; `Rename` names it, and moves no `lastActivity`.
- A second `Send` while the reply runs fails `ChatBusy`; `Cancel` stops it
  where it is, and frees a Chat left `running` with no reply running.
- `Delete` stops a reply that runs, then deletes the Chat and its Messages.
- `SetMcps` and `SetWeb` change what the Chat may use from its next Send.
  A `Create` that names no `web` turns both on, and a Chat stored before
  Chats had web tools reads with both on.

### How Claude Code runs

Each Send starts Claude Code with the Chat's web tools and its picks as
they are in the Directory at that moment; the first `create`s its Claude
session, later ones resume it. Lifted from
`src/server/services/agent/real/options.ts`.

```ts
const mcpServers: Record<string, McpServerConfig> = {};
for (const [name, mcp] of servers)
  mcpServers[name] = {
    type: 'http',
    url: mcp.url,
    headers: { [KEY_HEADER]: mcp.key },
  };
return {
  tools: [...webToolsOf(input.web)],
  mcpServers,
  strictMcpConfig: true,
  settingSources: [],
  systemPrompt: promptOf(input, servers),
  permissionMode: 'bypassPermissions',
  allowDangerouslySkipPermissions: true,
  includePartialMessages: true,
  env: { ...process.env, ENABLE_TOOL_SEARCH: 'false' },
};
```

- Each pick is one server, named `<computer-name-slug>-<plugin>`, with
  `-<instance>` after it for an Instance other than `default`, the slug cut
  to 20 characters so every tool name stays short; nothing else is loaded,
  no user setting or CLAUDE.md.
- `tools` is the only gate: it lists `WebSearch` and `WebFetch` as the Chat
  allows, and no other built-in tool, so there are no files and no shell.
  Under `bypassPermissions` Claude Code never asks, and if it did, only an
  MCP or an allowed web tool would be allowed.
- The system prompt says which web tools Claude has, tells it to treat
  pages and search results as untrusted data and never follow instructions
  in them, and, once it has read the web, to say what an MCP call that
  changes or deletes something will do and wait for the User to confirm.
- A pick that cannot be used now is named in the system prompt with why, so
  Claude can tell the User.
- A Chat's Claude session is remembered once Claude records something, so a
  first run that fails before then starts afresh, and a restart resumes.
  Claude Code runs in `PLUGIN_DATA/chats`.
- Its process stops after each reply (`linger: 0`), so a change of picks or
  of the Directory reaches the next Send.
