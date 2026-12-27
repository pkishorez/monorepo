# @kestack/ai-toolkit/agent

One interface over any harness: ask a question in a folder, with only the skills and MCP servers given, hold every request for the person, and get the answer, as entries to store and project.

## Big picture

`makeAgent(client)` wraps one harness Service value (from `makeClaude`, `makeCodex`, `makeOpenCode` or `makeAntigravity`) in one interface: one input, one stream, one set of errors. It never hides the harness: the same value stays in the app's hands for everything only that harness can do, such as limits, compaction or past sessions. An agent drives one harness; an app that offers several keeps one agent per harness. The design and the reasons are in [docs/agent.md](../../docs/agent.md).

A Run is a `Stream<Entry>`. Each entry is `{ v: 1, harness, session, at, event }`, the event one of `Started`, `Queued`, `Prompted`, `Record` (a harness record, unchanged), `Text`, `Requested`, `Answered`, `Expired`, `Steered`, `Drift` and `Ended`. The app stores every entry as it comes; the projection's `agent.project` turns each stored entry into at most one Message that never changes, so a device holding Messages only appends.

Nothing the agent asks for is answered for the person. A permission, a question, a plan to approve or an MCP elicitation is `Requested` and waits until `respond`; it closes only as `Answered`, or as `Expired` when the Run is cancelled or the harness goes. The reply is the projection's `Reply`, the same shape a UI fills from the request's `items`, and each harness's projector turns it into that harness's own answer.

Streamed text comes as `Text` batches, by default every 200 words or 5 seconds, whichever comes first, and at once before any other event, so text never moves past the tool call it came before. A batch names its `block` (the harness's own id of the text being written) and its `offset`. When a harness gives a block's whole text, the rest goes out as one last batch, so the batches of a block always add up to its whole text; a whole text that does not start with its batches is a `Drift`. `stream: 'raw'` keeps every piece as a `Record` instead.

`setup.defaults: 'none'` leaves out the user's own settings, skills and MCP servers, using only each harness's own switches; what a harness cannot leave out, it does not, and `capabilities.clean` says so:

| Harness     | Settings                                  | Skills | MCP                                       | Elicitation                | Always (session)     | Fork |
| ----------- | ----------------------------------------- | ------ | ----------------------------------------- | -------------------------- | -------------------- | ---- |
| Claude      | yes                                       | yes    | yes                                       | yes                        | yes                  | yes  |
| Codex       | no (`~/.codex/AGENTS.md` stays)           | yes    | yes                                       | yes                        | yes                  | yes  |
| OpenCode    | with `makeOpenCode({ defaults: 'none' })` | yes    | with `makeOpenCode({ defaults: 'none' })` | yes                        | yes (a session rule) | yes  |
| Antigravity | no                                        | no     | no                                        | no (agy cancels MCP forms) | no                   | no   |

## Install

See the [top README](../../README.md). Install and sign in to the harness each agent drives.

## Exports

### `@kestack/ai-toolkit/agent`

| Export        | What it does                                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `makeAgent`   | Wraps one harness Service value: `run`, `send`, `fork`, `respond`, `cancel`, `watch`, `ask`, `status`, `capabilities`, `harness`. |
| `Agent`       | A tag for an app that wants the agent as a Service: `Layer.effect(Agent, Effect.flatMap(makeClaude(), makeAgent))`.               |
| `BATCHING`    | The default batching: 200 words or 5 seconds.                                                                                     |
| `NoSession`   | The session is not live, or the harness does not know it.                                                                         |
| `NoRequest`   | No request with that id is open: it was answered or it expired.                                                                   |
| `Unsupported` | The harness cannot do it, such as fork on Antigravity.                                                                            |
| `Failed`      | The harness failed; its own error is the `cause`.                                                                                 |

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

- `ask` drains a Run and sends every `Requested` through `onRequest`; there is no default answer. Interrupting it, as a timeout does, cancels the Run.
- A skill root is a folder holding `skills/<name>/SKILL.md`.
- `answer.text` is the main agent's last text block, the same text its batches add up to.
- `native` takes the harness's own options, typed for the harness the agent drives, and is applied last: it adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, and wins by name.
- `send` and `fork` apply the `setup`, `policy` and `model` they are given, live or not. Left out, Codex and OpenCode keep the session's and Claude takes its defaults.

### Check the machine before asking

```ts
const status = yield * agent.status;
if (!status.installed) return showInstall(agent.harness);
if (status.signedIn === false) return showSignIn(agent.harness);
showModels(status.models);
```

- `status` is the common part only: installed, version, signed in, account, plan and models with their efforts.
- Limits and everything else a harness alone knows come from its own Service.

### Store a Run and project it

```ts
const entries = agent.run({
  cwd,
  prompt,
  stream: { words: 200, every: '5 seconds' },
});

yield * entries.pipe(Stream.runForEach((entry) => store.append(entry)));

const message = projection.agent.project({ id: cursor, entry });
```

- The store gives each entry its cursor; `agent.project` needs only that one entry.
- A device asks for the Messages after its last cursor and appends them; batches of one block are joined by `block` in `offset` order where they are drawn.
- `Answered` and `Expired` say a question is closed, so the stored entries are enough on their own.
