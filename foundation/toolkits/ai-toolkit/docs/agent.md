# The Agent: ask a question, get an answer

Status: built (`src/agent/`, exported as `@kestack/ai-toolkit/agent`). The
README of that subpath says how to use it; this page says why it is shaped so.

## Goal

One building block: given a harness, a folder and a question, run it and
give the answer. The caller decides what the agent sees (only these skills, only
these MCP servers, none of the user's own setup, where the harness allows
it), and nothing the agent asks for happens until the person says so: a tool
permission, a question, a plan, an MCP elicitation. Queue, steer, fork and
cancel work the same on every harness. Every harness record is kept as it
came, so a better projection later can read all of the history again.

## The layers

```
src/harness/<name>/   one Service per harness, in its own words
src/agent/            the Agent: one interface over one harness Service
src/projection/       records and stored entries in, Messages out
```

```ts
const claude = yield * makeClaude({ home }); // the harness, in full
const agent = yield * makeAgent(claude); // the common interface over it
```

- An agent wraps one harness Service value. The app makes the harness with
  its own options (`home`, the harness's config folder, so two sign-ins of
  one harness are two values) and keeps it: anything the Agent does not
  offer, such as limits, compaction or past sessions, is a call on that
  same value. The Agent never wraps or reshapes those.
- The Agent holds only what means the same on every harness: running,
  requests, text, `status` and `capabilities`. A shared shape for limits
  would fit no harness, so there is none.
- `native` on an input is the harness's own options, typed by the harness
  the agent wraps, applied last. It adds to what `setup` and `policy` made
  (MCP servers, plugins, config, permission rules), and wins where both name
  the same thing.
- A `send` or `fork` applies the `setup`, `policy` and `model` it is given.
  What it leaves out is the harness's to decide: Codex and OpenCode keep the
  session's, Claude takes its defaults, so an app gives Claude the same input
  on every `send`.
- An `ask` that is interrupted, or fails, cancels its Run.
- The Agent imports each harness's `contract/` and the projection; the
  projection imports only harness contracts. Each harness's projector is the
  one place that knows how to show that harness's requests (`question`) and
  how to turn a person's reply into its answer (`answer`); the Agent reuses
  both, so request knowledge is never written twice.
- Storage belongs to the app. The toolkit stores nothing.

## API

```ts
agent.run(input); // Stream<Entry>: a new session and its first Run
agent.send({ ...input, session, mode }); // 'queue' (default) or 'steer'
agent.fork({ ...input, session, at });
agent.respond(session, requestId, reply);
agent.cancel(session);
agent.watch(session); // Stream<Live>: running, open requests
agent.ask({ ...input, onRequest }); // Effect<Answer>; every request through onRequest
agent.status; // Effect<Status>: installed, version, signed in, models
agent.capabilities; // what this harness can do
agent.harness; // 'claude' | 'codex' | 'opencode' | 'antigravity'
```

Every method fails with one of four errors: `NoSession` (not live, or not
known to the harness), `NoRequest` (answered or expired), `Unsupported` (the
harness cannot do it) or `Failed` (the harness's own error as `cause`).

`status` never fails for a missing harness: it says `installed: false`.
Signed in is read the harness's own way: Claude's account, Codex's
`account`, OpenCode's connected integrations, Antigravity's `session/new`
refusing without a sign-in. Antigravity gives no account, only a tier.

The input: `cwd`, `prompt`, `images?`, `setup?` (`defaults:
'user' | 'none'`, `skills` roots, `mcp`, `instructions`), `policy?` (`level:
'ask' | 'edits' | 'auto' | 'full'`, `plan`), `model?` (`id`, `effort`),
`stream?` (`{ words, every }` or `'raw'`), `native?` (the harness's own
options, applied last). A skill root is a folder holding
`skills/<name>/SKILL.md`; Claude loads it as a local plugin, Codex as a
capability root of the thread.

A reply is the projection's `Reply`: per item of the request, the choices and
typed words, or `null` for declined. A UI fills it from the request's
`items`, so one shape answers a permission, a question, a plan and an
elicitation on every harness. "Always" is a choice where the harness can keep
it for the session.

## Requests: nothing happens unasked

A request is `Requested` and waits. It closes as `Answered` when `respond`
reached the harness, or as `Expired` when the Run ended without an answer
(cancelled, or the harness went). A reply sent just as the Run ends still
counts as `Answered`. Per harness:

- **Claude.** The harness owns `onElicitation` beside `canUseTool`; without
  it Claude Code declines every MCP elicitation by itself. `ExitPlanMode` is
  an approval of the plan, `AskUserQuestion` a question. "Always" keeps the
  request's rules for the session only.
- **Codex.** Approvals, `item/tool/requestUserInput` and MCP elicitations are
  server requests. An MCP tool call brings Codex's own approval, then the
  server's form. "Always" is `acceptForSession`, or `persist: 'session'` for
  an MCP tool.
- **OpenCode.** An MCP form is filed under `global` with its folder; the
  harness gives it to the Run in progress in that folder (two sessions in
  one folder cannot be told apart). "Always" replies `once` and adds an
  allow rule to the session, since OpenCode's own `always` is per project.
- **Antigravity.** Permissions offer only allow and deny. agy cancels MCP
  forms itself, so they never reach the person.

## Stored entries

A Run is a stream of `{ v: 1, harness, session, at, event }`:

| Event       | When                                                                 |
| ----------- | -------------------------------------------------------------------- |
| `Started`   | first, with the native session id                                    |
| `Prompted`  | the prompt and images of this Run                                    |
| `Queued`    | a `send` waits behind a Run                                          |
| `Record`    | one harness record, unchanged                                        |
| `Text`      | a batch of streamed text                                             |
| `Requested` | the agent asks; the request's `native` field is the harness's own    |
| `Answered`  | the reply reached the harness                                        |
| `Expired`   | the request closed without an answer                                 |
| `Steered`   | a steer was taken, where the agent took it                           |
| `Drift`     | a block's whole text does not start with its batches                 |
| `Ended`     | always last: status, error, the answer's text, the harness's own end |

The entry's shape only grows: fields are added, never renamed or removed.

## Streaming text

Each adapter names every piece of text by `block`, the harness's own id of
the text being written (Claude: message id and index; Codex: item id;
OpenCode: assistant message and ordinal; Antigravity has none, so its blocks
are numbered per Run, a new one after any other update). The core gathers
pieces per block and sends one `Text { block, channel, agent, offset, text }`
when the words are reached, the time is up, the block changes, or any other
event comes, so text never moves past the tool call it came before. Pieces
are not stored, unless `stream: 'raw'` keeps each as a `Record`.

When a harness gives a block's whole text, the rest goes out as one last
batch, so the batches always add up to the whole text; a block that never
streamed gets all of it this way. A whole text that does not start with its
batches is a `Drift`, a bug for the tests to catch. `Ended.text` is the main
agent's last text block.

## Projection: one entry, one Message, never changed

`projection.agent.project({ id, entry })` makes at most one Message from one
stored entry, with the id the store gave it. Text comes only from `Text`
entries; a whole record keeps its other parts but not its text. What links
Messages is an id matched where they are drawn: batches by `block` in
`offset` order, a call and its result by `call`, a request and its answer by
`request`. So a device asks for the Messages after its last cursor and only
appends.

## Staying compatible

| Table    | Where   | Mode         | Promise                                                    |
| -------- | ------- | ------------ | ---------------------------------------------------------- |
| Entries  | backend | `persistent` | Read forever; its snapshot test refuses a breaking change. |
| Messages | device  | `disposable` | A cache of the entries; a breaking change wipes and syncs. |

A projector that makes different Messages with the same schema does not
break the schema, so the Message table's contract carries a projector
version, bumped when projection changes, and that bump wipes it the same way.

1. Raw in, raw stored. No harness record is changed before it is stored.
2. Shapes only grow. A UI ignores a part it does not know.
3. Projectors read loosely; an entry they do not know is an `unknown` part.
4. Recordings stay and are replayed by the tests: entries project one at a
   time, the batches of every block add up to its whole text.
5. Each harness's e2e test records from the installed harness and fails when
   its shape drifts.

## Clean setup: each harness's own switches only

No temporary home folders, no copied sign-in, nothing written to the user's
files. One exception, kept small: OpenCode's host has no switch for its global
config, so `defaults: 'none'` points it at an empty folder made for the host
and removed with it; sign-in stays the user's. What a harness cannot leave out with a switch of its own, it does not,
and `capabilities.clean` says so.

| Harness     | Leaves out                                                                                                 | Cannot leave out                                |
| ----------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Claude      | settings and CLAUDE.md (`settingSources: []`), MCP (`strictMcpConfig`), skills (allow-list)                | built-in skills, plugins and agents             |
| Codex       | every user MCP server and skill, by name, plus apps, hooks and plugins, in the thread config               | `~/.codex/AGENTS.md`                            |
| OpenCode    | the user's skills (a session rule); config, instructions and MCP with `makeOpenCode({ defaults: 'none' })` | nothing                                         |
| Antigravity | nothing                                                                                                    | settings, hooks, skills, MCP servers, GEMINI.md |

## Known limits

- Claude Code restarts to take a new `setup`, `policy` or `model`, so what was
  allowed "always" in the session is asked again. A session it does not keep
  (`persistSession: false`) cannot restart.
- Codex and Antigravity refuse a new `setup` (and Antigravity a move to or from
  `full`) while a Run is in progress.
- Antigravity takes `instructions` only on `run`.
- OpenCode's tool call event has no tool name; its projector guesses the
  kind from the input.
- On a machine where agy's own hooks deny tool calls, Antigravity asks for
  nothing; its requests are tested on the fake only.
