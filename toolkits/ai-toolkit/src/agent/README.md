# @kestack/ai-toolkit/agent

One Service over every harness: ask a question in a folder, with only the skills and MCP servers given, hold every request for the person, and get the answer, as entries to store and project.

## Big picture

`Agent` drives the harness Services the app provides (Claude, Codex, OpenCode, Antigravity) through one input and one stream, and never hides them: each harness stays reachable through its own subpath. The design and the reasons are in [docs/agent.md](../../docs/agent.md).

A Run is a `Stream<Entry>`. Each entry is `{ v: 1, harness, session, at, event }`, the event one of `Started`, `Queued`, `Prompted`, `Record` (a harness record, unchanged), `Text`, `Requested`, `Answered`, `Expired`, `Steered`, `Drift` and `Ended`. The app stores every entry as it comes; the projection's `agent.project` turns each stored entry into at most one Message that never changes, so a device holding Messages only appends.

Nothing the agent asks for is answered for the person. A permission, a question, a plan to approve or an MCP elicitation is `Requested` and waits until `respond`; it closes only as `Answered`, or as `Expired` when the Run is cancelled or the harness goes. The reply is the projection's `Reply`, the same shape a UI fills from the request's `items`, and each harness's projector turns it into that harness's own answer.

Streamed text comes as `Text` batches, by default every 200 words or 5 seconds, whichever comes first, and at once before any other event, so text never moves past the tool call it came before. A batch names its `block` (the harness's own id of the text being written) and its `offset`. When a harness gives a block's whole text, the rest goes out as one last batch, so the batches of a block always add up to its whole text; a whole text that does not start with its batches is a `Drift`. `stream: 'raw'` keeps every piece as a `Record` instead.

`setup.defaults: 'none'` leaves out the user's own settings, skills and MCP servers, using only each harness's own switches; what a harness cannot leave out, it does not, and `capabilities(harness).clean` says so:

| Harness     | Settings                        | Skills | MCP                    | Elicitation                | Always (session)     | Fork |
| ----------- | ------------------------------- | ------ | ---------------------- | -------------------------- | -------------------- | ---- |
| Claude      | yes                             | yes    | yes                    | yes                        | yes                  | yes  |
| Codex       | no (`~/.codex/AGENTS.md` stays) | yes    | yes                    | yes                        | yes                  | yes  |
| OpenCode    | only with a clean host          | yes    | only with a clean host | yes                        | yes (a session rule) | yes  |
| Antigravity | no                              | no     | no                     | no (agy cancels MCP forms) | no                   | no   |

## Install

See the [top README](../../README.md). Provide the Layers of the harnesses you use; the Agent drives only those.

## Exports

### `@kestack/ai-toolkit/agent`

| Export       | What it does                                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `Agent`      | The Service: `run`, `send`, `fork`, `respond`, `cancel`, `watch`, `capabilities` and `ask`.                       |
| `layer`      | The `Agent` Layer over whichever harness Services are provided; `opencode.clean` says the OpenCode host is clean. |
| `BATCHING`   | The default batching: 200 words or 5 seconds.                                                                     |
| `AgentError` | The error for a harness that is not provided, cannot start, or refuses a request.                                 |
| `NotLive`    | The error for a call that needs a live session when there is none.                                                |

## Usage

### Ask in a clean folder and hold every request

From `tests/claude.e2e.test.ts`: only the given skill and MCP server, and the MCP server's question held for the person.

```ts
import { Effect, Layer } from 'effect';
import { Agent, layer } from '@kestack/ai-toolkit/agent';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';

const program = Effect.gen(function* () {
  const agent = yield* Agent;
  return yield* agent.ask({
    harness: 'claude',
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
}).pipe(Effect.provide(layer().pipe(Layer.provide(ClaudeReal.layer()))));
```

- `ask` drains a Run and sends every `Requested` through `onRequest`; there is no default answer.
- A skill root is a folder holding `skills/<name>/SKILL.md`.
- `answer.text` is the main agent's last text block, the same text its batches add up to.

### Store a Run and project it

```ts
const entries = agent.run({
  harness: 'codex',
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
