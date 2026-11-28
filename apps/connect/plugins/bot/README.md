# @kestack/connect-plugin-bot

The bot Plugin: chats with Claude Code on a Computer, which may use the MCPs of every Plugin on every Computer of the User

## Big picture

A chat with Claude Code that runs on one of the User's Computers and can use
nothing but the Plugin MCPs the User picks for it, on any of their
Computers. It is the first Plugin that reads the Host API: it learns from
the Directory which Plugins have an MCP, where each one is, and the key of
the Computer it runs on. What a Plugin, the Directory and the Host API are
is in [../../CONTEXT.md](../../CONTEXT.md); why a Plugin is shaped this way is
in [../../docs/adr/](../../docs/adr/), above all 0008 (one package, its
doors) and 0013 (fake mode fakes only a Plugin's Edges).

The logic lives in three services under `src/server/services/`. `Sessions`
keeps the Sessions and their Messages in one Std Table, in memory for now,
and runs one reply at a time per Session. `Mcps` follows the Directory: the
list the User picks from, and, at each Send, once the first Directory has
come, the url and key of each pick that can be used, and why each other pick
cannot. `Agent` is the Edge: its real one runs Claude Code through
`@kestack/ai-toolkit/harness/claude`, with no built-in tools, no settings of
the user's, and only the picked MCPs, each called with its Computer's
`ke-connect-key`; its fake, in the `fake` door, streams a scripted reply and
calls nothing.

`Sessions` and `Messages` answer in the std-toolkit replica format: every
Entity changed after the one given, oldest change first, as one batch (empty
when there is none), then one batch per change. The Plugin UI syncs them
with `oldToNew({ subscribe })`. A reply is one assistant Message, `streaming`
while text and tool calls arrive, then `done`, `failed` or `cancelled`.

The Plugin UI's root Actor, `Bot`, places four Children, one more than
Kabuki's three, for two reasons: `replicas` only hosts the Replica runner,
which std-toolkit places once near the root, and `newChat` and `chat` never
exist together, since each lives in its own State, `Starting` or `Chatting`.
Beside them, `chats` lists every chat.

`ke-connect` runs `dist/bot.mjs`, the Release, in its own process; under
`pnpm -F connect dev:real` it runs `src/server/main.ts` from source instead.
Claude Code must be installed and signed in on that Computer.

## Exports

### `./contract`

| Export            | What it does                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `BotPlugin`       | The Plugin Contract: its name, what it is about, its API, that it has a UI and no MCP of its own. |
| `BotApi`          | The Plugin API: `Mcps`, `Sessions`, `Messages`, `Create`, `Send`, `SetMcps` and `Cancel`.         |
| `Session`         | One chat: its title, its picked MCPs, whether it is idle, running or failed, and why it failed.   |
| `SessionState`    | `idle`, `running` or `failed`.                                                                    |
| `Message`         | One Message of a Session: the User's, or the reply, with its parts and its state.                 |
| `MessageState`    | `streaming`, `done`, `failed` or `cancelled`.                                                     |
| `Part`            | A piece of a Message: some text, or one tool call with its input and output.                      |
| `Mcp`             | One Plugin MCP the User may pick: where it is, what it does, and why it cannot be used now.       |
| `McpPick`         | A picked MCP: a Computer id and a Plugin name.                                                    |
| `Prompt`          | What the User sends: trimmed, one to 20,000 characters.                                           |
| `PROMPT_MAX`      | The longest a prompt may be, 20,000.                                                              |
| `SessionNotFound` | The error for a Session the Computer does not have.                                               |
| `SessionBusy`     | The error for a Send while the Session is still replying.                                         |

### `./server`

| Export      | What it does                                                                          |
| ----------- | ------------------------------------------------------------------------------------- |
| `botServer` | The Plugin Server over a given Agent Layer: its services and API handlers, to be run. |

### `./fake`

| Export      | What it does                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `fakeAgent` | The Agent with no Claude: a scripted reply, word by word, and one pretend call to a picked MCP. |

### `./ui`

The Plugin UI, which the App mounts at `/plugins/bot`; its exports are listed in [src/ui/](src/ui/).

## Usage

### Run it in a tab, on the fake agent

Fake mode runs the real Plugin Server in the tab with the fake Agent; the
Directory comes from whatever the App fakes. Trimmed from
`src/server/tests/server.test.ts`.

```ts
import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { inTab } from '@kestack/connect/plugin/tab';
import { BotApi } from '@kestack/connect-plugin-bot/contract';
import { fakeAgent } from '@kestack/connect-plugin-bot/fake';
import { botServer } from '@kestack/connect-plugin-bot/server';

const chat = Effect.gen(function* () {
  const protocol = yield* inTab(botServer(fakeAgent), {
    database: 'bot',
    host: {
      self,
      directory: Stream.concat(Stream.make(directory), Stream.never),
    },
  });
  const context = yield* Layer.build(protocol);
  const bot = yield* RpcClient.make(BotApi).pipe(
    Effect.provideContext(context),
  );
  yield* bot.Create({
    id: 'one',
    mcps: [{ computer: 'bob', plugin: 'todos' }],
  });
  yield* bot.Send({ session: 'one', id: 'm1', text: 'Hi' });
  return yield* Stream.runCollect(
    bot.Messages({ session: 'one', '>': null }).pipe(
      Stream.flattenIterable,
      Stream.filter(({ value }) => value.role === 'assistant'),
      Stream.takeUntil(({ value }) => value.state === 'done'),
    ),
  );
});
```

- `Send` answers with the User's Message at once; the reply streams on
  `Messages`, one batch per change.
- A second `Send` while the reply runs fails `SessionBusy`; `Cancel` stops
  it where it is, and frees a Session left `running` with no reply running.
- `src/server/main.ts` is the same server on the real Agent:
  `serve(botServer(agentLive))`.

### How Claude Code runs

Each Send starts Claude Code with the Session's picks as they are in the
Directory at that moment; the first `create`s its Claude session, later
ones resume it. Lifted from `src/server/services/agent/real/options.ts`.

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
  systemPrompt: promptOf(input.computer, servers),
  permissionMode: 'bypassPermissions',
  allowDangerouslySkipPermissions: true,
  includePartialMessages: true,
  env: { ...process.env, ENABLE_TOOL_SEARCH: 'false' },
};
```

- Each pick is one server, named `<computer-name-slug>-<plugin>`, the slug
  cut to 20 characters so every tool name stays short, reached at its
  `mcpUrl` with its Computer's key; nothing else is loaded, no built-in
  tool, no user setting or CLAUDE.md.
- A pick that cannot be used now is named in the system prompt with why, so
  Claude can tell the User.
- A first run that fails before Claude records anything starts afresh next
  time, rather than resuming a Claude session that has nothing in it.
- Tool search is off so the MCP tools are offered at once, with no
  built-in `ToolSearch` to find them.
- Its process stops after each reply (`linger: 0`), so a change of picks or
  of the Directory reaches the next Send.
- A tool call `mcp__<server>__<tool>` is shown as a Tool part with the
  Computer and Plugin its server name stands for.
