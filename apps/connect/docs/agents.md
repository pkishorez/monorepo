# Agents in Connect

Every app is agent-first. Pressing "+" in any app opens a chat with an agent
that knows the app (its Skill), remembers what it learned on this Computer
(its Learnings), and can use the app's own actions as tools. When the agent
wants to change something risky, it asks first with a Card, and the User
approves in the chat.

This doc was the build brief and now says what was built. The decisions
are ADRs 0063–0066. Words are in [CONTEXT.md](../CONTEXT.md).

## The tree

```
Device      this Browser: theme, storage, signed-in Accounts
└─ Cloud    only when signed in: the Computers in the User's order, the Plugin list
   └─ Computer   live through its CLI: Status, Agents, Models, Keys, Chats
      └─ Plugin  on a Computer; Frame ⇄ Hub RPC (native, Relay, Agent)
```

A setting lives at the level it belongs to and is never copied up. Cloud
keeps no agent preferences: only the Computers' order.

## 1. Each Computer's agent setup (CLI)

Kept by the CLI of each Computer, read and changed live from the Hub over the
forward. Cloud never stores or sees any of it.

- **Agents**: the providers ai-toolkit supports (`claude`, `codex`,
  `opencode`, `antigravity`). The CLI asks ai-toolkit's `status` for each:
  installed, version, signed in, account, models with their efforts. The
  User turns each on or off. Signing in stays with the provider for now:
  `claude` (then sign in), `codex login`, Antigravity's own app for `agy`.
  OpenCode runs inside the CLI through its SDK, so it is never missing; it
  is signed in once it has a provider, such as the Computer's OpenRouter Key.
- **Models**: one ordered list per Computer of `{provider, model, effort}`,
  picked from the models of the Agents that are on, sorted by drag across
  providers. It is the model picker everywhere. The top entry of the first
  Computer (in the User's order) is the default for every new Chat. No
  per-Plugin overrides, nothing remembered: the chip changes one Chat only.
  An OpenRouter model is OpenCode with `openrouter/<model>`, and OpenCode
  gets the Computer's OpenRouter Key.
- **Keys**: API keys such as `openrouter`, `gemini`. Behind a `Secrets`
  service (`get / set / remove / list`); `list` gives name and last 4 only,
  and a value never leaves the Computer over any RPC. Kept in their own
  `secrets.db` beside `ke-connect.db` (0600), never backed up. Moving Keys and
  sign-in data to the OS keychain later changes only `Secrets`' `real/`.
- **A Plugin gets only the Keys it declares** (`keys: ['openrouter']` in
  `Plugin.define`), as `CONNECT_KEY_<NAME>` in its server's environment, read
  through the kit's `Plugin.key('openrouter')`.
- **A Plugin may run its own agent work** with ai-toolkit directly (AI
  Explainer's renders). It reads the Computer's Models list through the kit
  to choose a model. The CLI does not record that work; the Plugin does.

## 2. Settings (Hub)

Settings becomes a list of places: a sidebar on desktop, a Stack on the phone.

- **Account**: signed-in Account, switching, signing out.
- **Computers**: the User's Computers, sorted by drag (`Connection.rank` in
  Cloud, `HubApi.Reorder`). Each opens its page: name, **Agents** (one row per
  provider: on/off with models when signed in; "Run `claude login` on
  <Computer>" with a copy button when installed but signed out; an install
  hint when missing; a banner offering to turn on what was found when nothing
  is on). A hint shows a command only where ai-toolkit's harness docs name
  one (`claude`, `codex login`, `npm install -g @openai/codex`); otherwise
  it links to the provider's own site (Claude Code, OpenCode, Antigravity).
  **Models** (the ordered list: add from on Agents at the model's default
  effort, change the effort from the row when the model has more than one,
  drag, remove),
  **Keys** (name, last 4, checked state; add or replace in a Dialog with a
  password field; remove), and the apps it runs.
- **Apps**: the catalog, updates, on/off per Computer, and each app's
  permissions.
- **This device**: theme, storage, version.

A Computer whose CLI is too old for these RPCs shows "Update ke-connect on
<Computer> to use agents".

## 3. Actions are queries and mutations

`Action.make` becomes two:

```ts
Action.query('list_explainers', { about, input, output, error, for })
Action.mutation('create_explainer', { about, input, output, error, for, risk: 'warning' })
```

- `risk` is required: `'safe' | 'warning' | 'danger'`.
- A query is given to the agent at once. A `safe` mutation runs at once and
  leaves a one-line note in the Chat. A `warning` or `danger` mutation waits
  for a Card.
- `plugin.json` gains `risk` per tool and keeps writing `changes` and
  `confirm` for older CLIs (`changes` = mutation, `confirm` = danger).
- MCP: a query is `readOnlyHint: true`; a mutation `readOnlyHint: false`;
  `danger` adds `destructiveHint: true`; every tool carries
  `_meta['connect/risk']`.
- Every Plugin moves over; old Packages are rebuilt and released.

## 4. Chats (CLI)

A **Chat** is one conversation with an agent about one Plugin. It runs on the
Computer that owns the chosen model (any Computer, to spread the load) and is
about the Plugin on the Computer the page shows (its **Target**), fixed for
the Chat.

- **Store**: `plugins/<plugin>/agent/chats.db` on the Chat's Computer, a
  persistent Std Table with snapshot tests: `Chat` (id, plugin, target,
  model, the provider's own session id, title, status `running | waiting |
  done | failed`, times, tokens), `Event` (the raw ai-toolkit entries, turned
  into messages on read, as Bot did), `Approval` (chat, call id, tool, exact
  input, risk, `waiting | approved | declined`). Every Chat is kept. A Plugin
  shows the 2 newest.
- **Starting fresh**: a new Chat knows only the Skill, this Computer's
  Learnings for the Plugin, and the Plugin's tools. Never old Chats.
- **Model**: model and effort may change mid-Chat; provider and Computer are
  fixed once the first message is sent.
- **The Door**: for each Chat the CLI opens a local MCP server on
  `127.0.0.1` with a secret for that Chat only. The agent sees only it:
  - only the Target Plugin's tools (fetched from Cloud's MCP), plus
    `read_learnings` and `save_learning`;
  - queries and `safe` mutations go straight through;
  - `warning` and `danger` calls are held: the Door saves an Approval, tells
    the agent "waiting for the User's approval", and the turn ends;
  - Approve makes exactly that call once with exactly that input and gives
    the result to the agent as its next turn; Decline tells it so.
  - It works the same for every provider (they run with `policy: 'ask'` and
    `setup.defaults: 'none'`) and survives a restart.
  - Every other tool is denied: a shell, file edits and the provider's own
    tools are refused with "Only this app's own tools and the web may be
    used in this Chat". Only the Door's tools and web search and fetch are
    allowed when the provider asks for them. No web search setting is
    passed yet, so Codex and OpenCode search the web only if they do so
    by default.
  - Recover Bot's gate: `git show 7bea8b945^:apps/connect/plugins/bot/...`.
- **Reaching the Target**: the Door calls `connect.<zone>/mcp` with a **Chat
  credential** that Cloud mints into the forwarded `Start`, naming the User,
  the Plugin and the Target, and good only for that Plugin's tools on that
  Computer. `mayCall` gains the row. When the Target is the Chat's own
  Computer the Door may call the Plugin's server locally.
- **The credential lives in memory.** The CLI keeps a Chat's credential only
  in memory, never on disk. It is good for 30 minutes
  (`CHAT_CREDENTIAL_MAX_AGE`), and the Hub mints a fresh one with every
  `Start`, `Send` and `Respond`, so a Chat left open, or a CLI restarted,
  picks it up again at the User's next message or answer.
- **Skill**: `skill.md` at the root of a Plugin's source, shipped in its
  Package. The Hub reads it from the Target (`Notes`) and passes it in
  `Start`.
- **Learnings**: `plugins/<plugin>/agent/learnings.md` on the Chat's
  Computer. Personal to that Computer; never synced. Read into the system
  prompt at start; `save_learning` adds or updates one entry; the system
  prompt says when and how. Format, at most ~50 entries, merged not repeated:

  ```
  ## <short title>
  - Learned: <one or two lines>
  - Why it matters: <one line>
  - From: <date> · chat <id>
  ```

- **Attention**: the CLI streams which Plugins have a Chat waiting for
  approval, or one that ended while its Chat was closed. In the Hub it is
  kept by the Account actor, which follows every online Computer's stream
  and gives each Plugin tab its dot.

## 5. The Agent RPC

**Hub page connection (`HostRpc`)**: the Hub knows which Plugin owns a Frame
and scopes every call to it, then forwards to the chosen Computer's CLI.

| Method         | Does                                                                     |
| -------------- | ------------------------------------------------------------------------ |
| `AgentChoices` | Computers in the User's order, each online or not, with its Models       |
| `AgentChats`   | the 2 newest Chats of this Plugin across online Computers                |
| `AgentStart`   | start a Chat `{computer, target, model, text}`; streams `ChatEvent`s     |
| `AgentSend`    | continue `{computer, chat, text, model?}`; streams                       |
| `AgentOpen`    | replay a Chat and follow it live; streams                                |
| `AgentRespond` | `{computer, chat, approval, approve}`                                    |
| `AgentCancel`  | stop the running turn                                                    |
| `AgentNotes`   | Skill and Learnings, for About                                           |
| `OpenSettings` | the Hub shows Settings → Computers, from the chat when no agent is ready |

**CLI (forwarded)**: `AgentsApi` in `cli/src/server/rpc/agents` (Providers,
SetAgent, Models, SetModels, Keys, SetKey, RemoveKey) and `ChatsApi` in
`cli/src/server/rpc/chats` (Chats, Start, Send, Open, Respond, Cancel, Notes,
Attention).

Shared Schemas live in `protocol/src/agent/`.

## 6. The Plugin folder on a Computer

Everything about a Plugin lives in its one folder, nested:

```
<computer>/plugins/<plugin>/
├── package/   a copy of the running Release (not a link into the cache):
│              plugin.json, server.mjs, ui.mjs, ui.css, tables.json,
│              skill.md, assets/
├── data/      Plugin data: plugin.db, files/   (the CLI never touches it)
├── agent/     the CLI's for this Plugin: learnings.md, chats.db
├── tables/    the tables.json of every Version it ran (exists)
├── source/    reserved for source files
└── plugin.log
```

The cache keeps only downloaded archives and the Version being checked.
Removing an app keeps its folder; `ke-connect remove --delete-data`
deletes all of it but `agent/`, so its Chats and Learnings stay.

## 7. The chat UI

- **Launcher** (web-platform, `components/launcher/`): a round button
  bottom-right that grows into its surface and shrinks back. One surface
  morph (spring, no bounce, ~400 ms open, ~200 ms close); "+" turns 45° into
  the header's ×; header, transcript and Dock fade in 40 ms apart from ~70%
  open. Desktop: a resizable panel on the right with an expand button; phone:
  full screen. Close: ×, Esc, a swipe right from the left edge, or pulling the
  header down, following the finger and finishing on a flick. Reduced
  motion: a crossfade. Every motion number lives here, so tuning is one
  folder.
- **actor-chat** (kit, `plugin/src/ui/actor-page/children/actor-chat/`): the
  Page shows the Launcher for every Plugin. Header: close, the agent chip
  (Computer · provider · model), a menu with the 2 newest Chats and "New
  chat". Transcript (web-platform's chat blocks): streamed text, one quiet
  status row naming the tool in use, follow-to-bottom unless scrolled up.
  Dock: the Composer, focused at once on desktop and after the morph on the
  phone. Opens on the newest Chat unless it ended.
- **Cards**: `Card.for(action, { load?, render })` in the Plugin's UI,
  registered in `Plugin.ui(def, { cards })`. `load(input)` is an optional
  Effect run in the Frame with the Plugin's own client, whose result is
  `data`; `render({ input, data })` draws the body only. Cards display, they
  never edit. The kit draws the buttons: `warning` a primary Approve and a
  plain Decline, the Chat closing ~1 s after the action starts; `danger` a
  red edge and a red button naming the result ("Delete 3 explainers"), set
  apart, the Chat staying open. With no Card the kit lists the input fields
  by their schema labels; while `load` runs, a skeleton; if it fails, the
  plain fields with a note.
- **Fake agent**: one, in the kit, for every Plugin in fake mode: streams a
  short reply, then proposes one of the Plugin's `warning`/`danger` mutations
  with its `example` input or one made from its schema.
- **Attention**: the Hub's tab for a Plugin shows an unread dot while one of
  its Chats waits or ended unseen. Opening it lands on `?chat=<computer>:<chat>`,
  which opens that Chat. OS notifications wait for a push service.

## 8. Permissions

`Plugin.define` declares broad access, shown in a confirm Dialog when an app
is added and again when an update asks for more:

- `keys: ['openrouter']` → "Uses these keys: OpenRouter"
- `agents: true` → "Runs AI agents on this Computer"
- `files: true` → "Reads and writes files"
- `network: true` → "Uses the network"

The build writes them into `plugin.json`. `ke-connect releases` copies each
Plugin's into the release list, and the dev Hub's list reads them from each
Plugin's built `dist/package/plugin.json` (written the first time its
Computer builds it), so the Apps page and both confirms show them outside
fake mode too.

What the User accepted is kept per browser, in that Account's local
listing: another browser asks again.
