# The Agent: ask a question, get an answer

Status: built (`src/agent/`, exported as `@kestack/ai-toolkit/agent`). The
README of that subpath says how to use it; this page says why it is shaped so.

## Goal

One building block: given a harness, a folder and a question, run it and
give the answer. The caller decides what the agent sees (only these skills, only
these MCP servers, none of the user's own setup, where the harness allows
it), and nothing the agent asks for happens until the person says so: a tool
permission, a question, a plan, an MCP elicitation. Queue, steer, fork and
cancel work the same on every harness, and what is stored replays exactly as it
happened. Every harness record is kept as it
came, so a better projection later can read all of the history again.

## The layers

```
src/harness/<name>/   one Service per harness, in its own words
src/agent/            the Agent: one interface over one harness Service
src/projection/       records in, Messages and a chat out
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
- Every `start`, `send` and `fork` carries the full settings. What it leaves
  out is the same default every time (`level: 'ask'`, no plan, the harness's
  default model), never what the session had before, so an app stores its
  settings itself.
- An `ask` that is interrupted, or fails, cancels its Run and closes the
  session it made.
- The Agent imports each harness's `contract/` and the projection; the
  projection imports only harness contracts. Each harness's projector is the
  one place that knows how to show that harness's requests (`question`) and
  how to turn a person's reply into its answer (`answer`); the Agent reuses
  both, so request knowledge is never written twice.
- Storage belongs to the app. The toolkit stores nothing.

## API

```ts
agent.events; // Stream<Event>: all that happens, in every session

agent.start(input); // Effect<{ session, run }>: a new session and its first Run
agent.send({ ...input, session, mode }); // 'queue' (default) or 'steer'
agent.fork({ ...input, session, at });
agent.respond(session, request, reply);
agent.cancel(session); // stops the reply; its jobs go on
agent.stopJob(session, job);
agent.close(session); // ends the process and its jobs; a send opens it again

agent.ask({ ...input, onRequest }); // Effect<Answer>; every request through onRequest
agent.status; // Effect<Status>: installed, version, signed in, models
agent.capabilities; // what this harness can do
agent.harness; // 'claude' | 'codex' | 'opencode' | 'antigravity'
```

A command says only that it was taken. What comes of it is in `events`, which
has one reader for the life of the agent: the app, which stores each event and
sends it on. A steer that joins gives back the Run it joined. When that Run is
cancelled or fails before the agent took the steer, the steer becomes a Run of
its own that ended `cancelled`, so its words are kept and never answered.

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
`native?` (the harness's own options, applied last). The app's own tools are
MCP servers. A skill root is a folder holding
`skills/<name>/SKILL.md`; Claude loads it as a local plugin, Codex as a
capability root of the thread.

A reply is the projection's `Reply`: per item of the request, the choices and
typed words, or `null` for declined. A UI fills it from the request's
`items`, so one shape answers a permission, a question, a plan and an
elicitation on every harness. "Always" is a choice where the harness can keep
it for the session.

## Requests: nothing happens unasked

A request is `asked` and waits. It closes as `answered` when `respond`
reached the harness, or as `expired` when the Run ended without an answer
(cancelled, or the harness went). A reply sent just as the Run ends still
counts as `answered`. Per harness:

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

## Events: records to append, a session to overwrite

```
{ type: 'record',  session, run, at, harness, version, data }   append
{ type: 'session', session, harness, status, queued, questions, jobs, error? }   overwrite
```

The app keeps two tables: records, appended forever and never changed, and one
row per session, replaced by each `session` event, always the whole of it.

| Status     | Means                                                            |
| ---------- | ---------------------------------------------------------------- |
| `starting` | the harness is starting                                          |
| `working`  | a reply is being written                                         |
| `waiting`  | a question is open, in `questions`                               |
| `idle`     | nothing is being written; `jobs` may still run in the background |
| `stopped`  | no process; `error` says why when it was not asked for           |

`data` of a record is one of:

| Type                     | When                                                     |
| ------------------------ | -------------------------------------------------------- |
| `started`                | first of a Run, `by` the `user` or by the `agent` itself |
| `prompted`               | the prompt and images of the Run                         |
| `queued`, `began`        | the Run waits behind another; its turn came              |
| `raw`                    | one harness record, unchanged                            |
| `text`                   | streamed text, joined                                    |
| `asked`                  | the agent asks; `native` is the harness's own request    |
| `answered`, `expired`    | the question closed, with the reply or without one       |
| `steered`                | a steer, at the place the agent took it                  |
| `jobStarted`, `jobEnded` | a background command or subagent                         |
| `ended`                  | last of a Run: status, error, `at` (where to fork)       |
| `interrupted`            | the app stopped while the session was busy               |

The states and jobs live in memory only. After a restart nothing runs, so the
app gives each stored session row to `interrupted(session, at)` and stores what
it gives back: one `interrupted` record and a `stopped` row, or nothing for a
session at rest.

## Text

A harness streams a few letters at a time. The Agent joins them per agent and
`block`, the harness's own id of the text being written, and saves one `text`
at 200 characters, after 200 ms, or before that agent's next record, so text
never moves past the tool call it came before. All else is saved as it came.
Live and replay are the same: the app stores a record, then sends that record.

When a harness gives a block's whole text, the rest goes out as one last piece,
so the pieces add up to it. `offset` says where a piece goes; one that starts
over at 0 replaces the text.

## Jobs

A command or subagent may outlive its reply. It is a job: the session is
`idle` with `jobs`, its process stays up, and `jobEnded` tells the end.
`cancel` leaves jobs alone, `stopJob` stops one, `close` stops all. Claude and
OpenCode wake up when a job ends and write a reply nobody asked for: a Run of
its own, `started` by the `agent`.

## Projection: records to Messages to a chat

```
record ── project ──▶ Message ── view ──▶ Chat
stored forever        a cache            drawn
```

- `project({ id, record })` is pure and looks at that one record. It makes at
  most one Message, with the record's id and a `parts` list.
- `view(messages)` is pure and links them: text grows from its pieces, a tool
  gets its result, a question its answer, a subagent its own thread. It works
  on any part of a session, such as the last page.
- The server stores records only and projects as it reads. A device may keep
  Messages, as a cache.

## Staying compatible

| Shape    | Where   | Kind       | Promise                                                                |
| -------- | ------- | ---------- | ---------------------------------------------------------------------- |
| Records  | server  | persistent | Read forever: only new optional fields and new types.                  |
| Messages | device  | disposable | May break. `PROJECTION` goes up, and the device wipes and syncs again. |
| Chat     | nowhere | drawn      | Made anew each time.                                                   |

`MessageSchema` holds `PROJECTION` as a literal, so raising it changes the
schema, which is what makes replica-toolkit drop a disposable table.

The tests hold these promises:

1. `projection/tests/stored/` keeps records as an earlier version stored them.
   They must always read, project and draw. Never edit one; add new ones.
2. `projection/tests/record.shape.txt` is the record's schema. A change to it
   in review must only add.
3. `projection/tests/projected/` keeps the Messages those records make. When
   they change, the tests fail until `PROJECTION` is raised.
4. `projection/tests/drawn/` keeps the chat they draw, to read in review.
5. Every recording of every fake is played through the Agent, and
   `checkRecords` checks what came: it survives JSON, every part of it draws,
   and cut off anywhere then `interrupted`, nothing is left running.
6. `pnpm test:e2e` runs one list of tests (`agent/tests/real.ts`) on all four
   real agents, and the same `checkRecords` on what they send. OpenCode runs
   for real over a scripted model.

After a change to the projection: raise `PROJECTION`, then run
`AI_TOOLKIT_FREEZE=1 pnpm test -u` and read the diff. The same command stores
the records of a new recording.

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

- Claude Code restarts to take a new `setup`, so what was allowed "always" in
  the session is asked again. While a job runs, such a `send` fails; the model,
  effort and policy still change. A session it does not keep
  (`persistSession: false`) cannot restart.
- Codex and Antigravity refuse a new `setup` (and Antigravity a move to or from
  `full`) while a Run is in progress.
- Codex at `ask` runs in a read-only sandbox, and a small model sometimes says
  so instead of asking.
- Codex tells a subagent's name, not its prompt.
- Antigravity at `ask` asks before commands, but writes files in the folder
  without asking.
- Antigravity takes `instructions` only on `start`, forks from the last reply
  only, reports no jobs, and mixes a subagent's work into the main thread.
- OpenCode's tool call event has no tool name; its projector guesses the
  kind from the input until the name comes.
- On a machine where agy's own hooks deny tool calls, Antigravity asks for
  nothing.
