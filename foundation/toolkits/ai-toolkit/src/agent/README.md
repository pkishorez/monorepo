# @kestack/ai-toolkit/agent

One interface over any harness: ask a question in a folder, with only the skills and MCP servers given, hold every request for the person, and store all that happens as records that replay the same.

## Big picture

`makeAgent(client)` wraps one harness Service value (from `makeClaude`, `makeCodex`, `makeOpenCode` or `makeAntigravity`) in one interface: one input, one stream of events, one set of errors. It never hides the harness: the same value stays in the app's hands for everything only that harness can do, such as limits, compaction or past sessions. An agent drives one harness; an app that offers several keeps one agent per harness. The design and the reasons are in [docs/agent.md](../../docs/agent.md).

Commands (`start`, `send`, `fork`, `cancel`…) only say they were taken. All that happens, in every session, comes from `agent.events`, one stream with one reader: a `record` to append and never change, or a `session`, the whole present state of a session, to overwrite. The app stores each and sends it on, so a live view and a replay are the same. The [projection](../projection/README.md) turns records into a chat.

A session is `starting`, `working`, `waiting` for an answer, `idle` or `stopped`. An `idle` session may still have `jobs`: background commands and subagents that outlive their reply. An agent woken by a job writes a Run of its own.

Nothing the agent asks for is answered for the person. A permission, a question, a plan to approve or an MCP elicitation is in the session's `questions` until `respond`. The reply is the projection's `Reply`, the same shape on every harness.

`setup.defaults: 'none'` leaves out the user's own settings, skills and MCP servers, using only each harness's own switches; what a harness cannot leave out, it does not, and `capabilities.clean` says so:

| Harness     | Settings                                  | Skills | MCP                                       | Elicitation                | Always (session)     | Fork       | Jobs |
| ----------- | ----------------------------------------- | ------ | ----------------------------------------- | -------------------------- | -------------------- | ---------- | ---- |
| Claude      | yes                                       | yes    | yes                                       | yes                        | yes                  | yes        | yes  |
| Codex       | no (`~/.codex/AGENTS.md` stays)           | yes    | yes                                       | yes                        | yes                  | yes        | yes  |
| OpenCode    | with `makeOpenCode({ defaults: 'none' })` | yes    | with `makeOpenCode({ defaults: 'none' })` | yes                        | yes (a session rule) | yes        | yes  |
| Antigravity | no                                        | no     | no                                        | no (agy cancels MCP forms) | no                   | last reply | no   |

## Install

See the [top README](../../README.md). Install and sign in to the harness each agent drives.

## Exports

### `@kestack/ai-toolkit/agent`

| Export        | What it does                                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `makeAgent`   | Wraps one harness Service value: `events`, `start`, `send`, `fork`, `respond`, `cancel`, `stopJob`, `close`, `ask`, `status`, `capabilities`, `harness`. |
| `Agent`       | A tag for an app that wants the agent as a Service: `Layer.effect(Agent, Effect.flatMap(makeClaude(), makeAgent))`.                                      |
| `interrupted` | Gives the events that put a stored session at rest after the app restarted.                                                                              |
| `NoSession`   | The session is not live, or the harness does not know it.                                                                                                |
| `NoRequest`   | No request with that id is open: it was answered or it expired.                                                                                          |
| `Unsupported` | The harness cannot do it, such as fork from an earlier reply on Antigravity.                                                                             |
| `Failed`      | The harness failed; its own error is the `cause`.                                                                                                        |

## Usage

### Ask in a clean folder and hold every request

From `tests/claude.e2e.test.ts`: only the given skill and MCP server, and the MCP server's question held for the person.

```ts
import { Effect } from 'effect';
import { makeAgent } from '@kestack/ai-toolkit/agent';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';

const program = Effect.gen(function* () {
  const agent = yield* makeAgent(yield* makeClaude());
  return yield* agent.ask({
    cwd: '/work/repo',
    prompt: 'Call the pick_colour tool once, then reply with what it returned.',
    model: { id: 'haiku' },
    policy: { level: 'ask' },
    setup: {
      defaults: 'none',
      skills: ['/work/skills'],
      mcp: { fixture: { command: 'node', args: ['mcp.mjs'] } },
    },
    onRequest: (request) => showAndWait(request),
  });
}).pipe(Effect.scoped);
```

- `ask` is one question and one answer: its session is closed after, and is not in `events`. Every request goes through `onRequest`; there is no default answer. Interrupting it, as a timeout does, cancels the Run.
- A skill root is a folder holding `skills/<name>/SKILL.md`.
- `answer.text` is the main agent's last text.
- Claude Code gives up on a tool call after a minute, and may make it again. An MCP server with a `url` whose tools take longer, such as one that asks a person, gives a `callTimeout`. Claude and Codex use it; the others ignore it.
- `native` takes the harness's own options, typed for the harness the agent drives, and is applied last: it adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, and wins by name.
- Every `start`, `send` and `fork` carries the full settings. What is left out is the default, not what the session had.
- `model.speed` is the id of one of the model's `speeds`, or `'standard'`: Claude's Fast mode, or a service tier of Codex. A model with no `speeds` has one speed.

### Check the machine before asking

```ts
const status = yield * agent.status;
if (!status.installed) return showInstall(agent.harness);
if (status.signedIn === false) return showSignIn(agent.harness);
showModels(status.models);
```

- `status` is the common part only: installed, version, signed in, account, plan and models with their efforts and speeds.
- Limits and everything else a harness alone knows come from its own Service.

### Run a chat

```ts
yield *
  agent.events.pipe(
    Stream.runForEach((event) =>
      event.type === 'record' ? records.append(event) : sessions.put(event),
    ),
    Effect.forkScoped,
  );

const { session } = yield * agent.start({ cwd, prompt, ...settings });
yield * agent.send({ cwd, prompt: 'And the tests.', session, ...settings });
yield *
  agent.send({ cwd, prompt: 'Stop.', session, mode: 'steer', ...settings });

const chat = view(rows.flatMap((row) => project(row) ?? []));
```

- `records.append` and `sessions.put` are the app's own store. A row is `{ id, record }`; the id is the store's, in the order the records came.
- `chat` has the main thread, each subagent's own thread, jobs and queued prompts, ready to draw.
- On start, before any command, the app stores `interrupted(session, now)` for each stored session, since nothing runs any more.
