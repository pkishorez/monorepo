# @kestack/connect-plugin-bot

The bot Plugin: chats with Claude Code on a Computer, which may use the MCPs of every Plugin on every Computer of the User

## Big picture

A chat with Claude Code that runs on one of the User's Computers and can use
nothing but the Plugin MCPs the User picks for it, Instance by Instance, on
any of their Computers. It is laid out as
[todos](../todos/README.md#lay-out-a-plugin-like-this-one) is, and is the
Plugin that reads the Directory: it learns from it which Instances have an
MCP, where each one is, and the key of its Computer. What a Plugin, an
Instance, the Directory and a Chat are is in
[../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is in
[../../docs/adr/](../../docs/adr/), above all 0013 (fake mode fakes only a
Plugin's Edges), 0020 and 0022.

Its logic is in `src/chats/`. `chats.ts` keeps the Chats and their Messages
in SQLite through `Plugin.table`, so they survive a restart, and runs one
reply at a time per Chat; a reply a stop cut short is kept as `cancelled`
when it opens again. `mcps.ts` follows the Directory: the list the User picks
from, and, at each Send, once the first Directory has come, the url and key
of each pick that can be used, and why each other pick cannot. `agent/` is
the Edge: `claude.ts` runs Claude Code through
`@kestack/ai-toolkit/harness/claude`, and remembers each Chat's Claude
session in its own table, so a Chat resumes after a restart; `fake.ts`
streams a scripted reply and calls nothing.

`Chats` and `Messages` answer in the std-toolkit replica format: every
Entity changed after the one given, oldest change first, as one batch (empty
when there is none), then one batch per change; a deleted one comes as its
tombstone. A Plugin UI syncs them with `oldToNew({ subscribe })` and sorts
the Chats by `lastActivity`, newest first. A reply is one assistant Message,
`streaming` while text and tool calls arrive, then `done`, `failed` or
`cancelled`.

Its own UI does exactly that: a std-toolkit Replica per bot Instance keeps
the Chats and Messages on the device, so offline, or while the Computer or
the Instance is away, the chats still show, read-only, with their age. A
copy is deleted only when a live list of Instances no longer has it. It
needs `PluginLinks` and a `Store` from the App.

`ke-connect` runs `dist/bot.mjs`, the Release. Claude Code must be installed
and signed in on that Computer.

## Exports

### `./api`

| Export         | What it does                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `BotPlugin`    | The Plugin Contract: its name, what it is about, and its API; it has no MCP of its own.                           |
| `BotApi`       | The Plugin API: `Mcps`, `Chats`, `Messages`, `Create`, `Rename`, `Delete`, `Send`, `SetMcps` and `Cancel`.        |
| `Chat`         | One Chat: its title, picked MCPs, whether it is idle, running or failed, why it failed, and its last activity.    |
| `ChatState`    | `idle`, `running` or `failed`.                                                                                    |
| `Message`      | One Message of a Chat: the User's, or the reply, with its parts and its state.                                    |
| `MessageState` | `streaming`, `done`, `failed` or `cancelled`.                                                                     |
| `Part`         | A piece of a Message: some text, or one tool call with its Instance, input and output.                            |
| `TextPart`     | A Part of text.                                                                                                   |
| `ToolPart`     | A Part that is one tool call.                                                                                     |
| `Mcp`          | One Instance's MCP the User may pick: its Computer, Plugin and Instance, what it does, and why it cannot be used. |
| `McpPick`      | A picked MCP: a Computer id, a Plugin and an Instance name.                                                       |
| `Prompt`       | What the User sends: trimmed, one to 20,000 characters.                                                           |
| `PROMPT_MAX`   | The longest a prompt may be, 20,000.                                                                              |
| `Title`        | A Chat's title as the User renames it: trimmed, one to 200 characters.                                            |
| `TITLE_MAX`    | The longest a title may be, 200.                                                                                  |
| `ChatNotFound` | The error for a Chat the Instance does not have, or has deleted.                                                  |
| `ChatBusy`     | The error for a Send while the Chat is still replying.                                                            |

### `./server`

| Export    | What it does                                   |
| --------- | ---------------------------------------------- |
| `default` | The Plugin Server on Claude Code, for `serve`. |

### `./fake`

| Export       | What it does                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `fakeAgent`  | The Agent with no Claude: a scripted reply, word by word, and one pretend call to a picked MCP. |
| `fakeServer` | The Plugin Server on `fakeAgent`, for `inTab` in fake mode and for tests.                       |

### `./ui`

The Plugin UI, which the App mounts at `/plugins/bot`; its exports are listed in [src/ui/](src/ui/).

## Usage

### Chat over the Plugin API, and find the Chat again after a restart

The server runs on its address against a fake Host API, on the fake agent,
and keeps its Chats in `PLUGIN_DATA`. Trimmed from
`src/tests/server.test.ts`.

```ts
await live(
  Effect.gen(function* () {
    const { bot } = yield* botAt(data);
    yield* bot.Create({
      id: 'one',
      mcps: [{ computer: 'bob', plugin: 'todos', instance: 'work' }],
    });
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

### How Claude Code runs

Each Send starts Claude Code with the Chat's picks as they are in the
Directory at that moment; the first `create`s its Claude session, later
ones resume it. Lifted from `src/chats/agent/options.ts`.

```ts
const mcpServers: Record<string, McpServerConfig> = {};
for (const [name, mcp] of servers)
  mcpServers[name] = {
    type: 'http',
    url: mcp.url,
    headers: { [KEY_HEADER]: mcp.key },
  };
return {
  tools: [],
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
  no built-in tool, no user setting or CLAUDE.md.
- A pick that cannot be used now is named in the system prompt with why, so
  Claude can tell the User.
- A Chat's Claude session is remembered once Claude records something, so a
  first run that fails before then starts afresh, and a restart resumes.
  Claude Code runs in `PLUGIN_DATA/chats`.
- Its process stops after each reply (`linger: 0`), so a change of picks or
  of the Directory reaches the next Send.
