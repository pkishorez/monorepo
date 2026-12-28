# @kestack/ai-toolkit

Coding agent harnesses as Effect Services, each true to its own harness: Claude Code, Codex, OpenCode, Antigravity and any ACP agent, with one live instance per session and a fake for each, one Agent over them that asks a question and holds every request for the person, and projectors that turn their records into Messages

## Big picture

Each Coding Harness has its own SDK or protocol, its own records and its own idea of a session. This package does not put one shape over them. It gives each harness as its own Effect Service, typed in that harness's words, so nothing the harness can do is out of reach. What is common to them lives beside them, in `src/agent/`: `makeAgent` wraps one harness Service value in the same `Agent` interface, with one input (setup, policy, model), one stream of events to store, background jobs, and every request held for the person ([docs/agent.md](docs/agent.md)). Anything richer, such as Claude's limits or Codex's compaction, stays on the harness Service itself, the same instance the Agent drives.

Every Service is made as a plain value, `makeClaude`, `makeCodex`, `makeOpenCode` or `makeAntigravity`, which starts nothing until first used and takes `home`, the harness's own config folder, so two sign-ins of one harness can run side by side. It has the same few verbs where its harness can do them: `run`, `fork` and `send` stream a Run, first `Started` with the harness's native id and last `Ended`; `send` queues behind the Run in progress, or with `mode: 'steer'` joins it where the harness steers; `respond` and `cancel` reach the live instance; `stopJob` stops a background job; `watch` and `live` show the instance, and `listen` gives what happens outside a Run. The native id is the only id. A router keeps at most one live instance per id, starts one on demand and lets it go after `linger`, never while a job runs. The rest of each Service is what that harness alone can answer: context usage, rate limits, models, past sessions and more. The package keeps nothing on disk.

How the parts fit together is in [docs/story.md](docs/story.md). The source is grouped by kind: every harness lives under `src/harness/` and is exported under `./harness/*`, so other kinds, such as speech, can sit beside it later. The harness folders share no code and import nothing from each other. The rules they follow are in [docs/contract.md](docs/contract.md).

Beside them, `src/projection/` turns stored records into one kind of Message, and Messages into a chat a UI draws. Its projectors import only each harness's `contract/` types.

## Install

```sh
pnpm add @kestack/ai-toolkit effect
```

- `effect`: every Service, Stream and error is an Effect value. The package is built on Effect 4.1.

Install and sign in to the harnesses you use: `claude`, `codex`, `agy`, or any other ACP agent. OpenCode runs in-process through `@opencode/sdk`. Node 24 or newer.

With npm, OpenCode also needs one copy of Effect, or some of its calls fail: its SDK pins an older one. Add this to your `package.json`, beside `effect` in its `dependencies`. pnpm needs nothing.

```json
{
  "overrides": {
    "effect": "$effect"
  }
}
```

## Exports

Each harness is one Service in three subpaths: the Service and its errors, `/real` for `make<Name>` and `layer` over the real harness, and `/fake` for the same over recordings. ACP gives the Service's type instead of a tag, so an app declares one tag per ACP agent and makes its Layer with `layer(tag, options)`. Their tables are in each harness's README.

| Subpath                                                                                                                  | What it does                                                    |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| [`./harness/claude`](src/harness/claude/README.md), `./harness/claude/real`, `./harness/claude/fake`                     | Claude Code through the Claude Agent SDK.                       |
| [`./harness/codex`](src/harness/codex/README.md), `./harness/codex/real`, `./harness/codex/fake`                         | Codex through `codex app-server`.                               |
| [`./harness/opencode`](src/harness/opencode/README.md), `./harness/opencode/real`, `./harness/opencode/fake`             | OpenCode v2, hosted in-process by `@opencode/sdk/effect`.       |
| [`./harness/antigravity`](src/harness/antigravity/README.md), `./harness/antigravity/real`, `./harness/antigravity/fake` | Antigravity through `agy acp`, with its own extensions.         |
| [`./harness/acp`](src/harness/acp/README.md), `./harness/acp/real`, `./harness/acp/fake`                                 | Any Agent Client Protocol agent, one tag per agent.             |
| [`./agent`](src/agent/README.md)                                                                                         | One interface over any harness: chat, ask, hold requests, jobs. |
| [`./projection`](src/projection/README.md)                                                                               | From stored records to a chat ready to draw.                    |

## Usage

### Ask through the Agent, then ask Claude directly

```ts
import { Effect } from 'effect';
import { makeAgent } from '@kestack/ai-toolkit/agent';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';

const program = Effect.gen(function* () {
  const claude = yield* makeClaude({ home: '/Users/me/.claude-work' });
  const agent = yield* makeAgent(claude);

  const answer = yield* agent.ask({
    cwd: '/work/repo',
    prompt: 'Why is the build slow?',
    policy: { level: 'ask' },
    onRequest: (request) => showAndWait(request),
  });

  const limits = yield* claude.limits();
  return { answer, limits };
}).pipe(Effect.scoped);
```

- `makeAgent(yield* makeCodex())` gives the same `agent`; nothing after it changes.
- `claude` and `agent` share one instance and one config folder.

### Hand a Claude session over to Codex

A fork of a Claude session, kept nowhere, summarizes it as data, and a new Codex session carries on from the summary. Trimmed from `src/harness/tests/handoff.e2e.test.ts`.

```ts
import { Effect, Stream } from 'effect';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/real';

const handoff = (session: string, cwd: string) =>
  Effect.gen(function* () {
    const claude = yield* makeClaude();
    const codex = yield* makeCodex();
    const outs = yield* Stream.runCollect(
      claude.fork({
        session,
        cwd,
        prompt: 'Summarize this conversation for another agent.',
        options: {
          persistSession: false,
          outputFormat: { type: 'json_schema', schema: summarySchema },
        },
      }),
    );
    const summary = structuredSummary(outs);
    return codex.run({
      thread: { cwd },
      turn: { input: [{ type: 'text', text: summary, text_elements: [] }] },
    });
  });
```

- Each Service streams its own records: Claude's `SDKMessage`, Codex's app-server notifications. Only data crosses between them.
- `fork` and `run` both start with `Started`, so the new native session id is known before any reply.
- A second `send` to the same session while its instance is live goes to that instance; after `linger` it resumes instead.
