# @kestack/ai-toolkit

Claude Code and OpenCode as Effect Services, each true to its own harness, with one live instance per session and a fake for each, one Agent over them that asks a question and holds every request for the person, the accounts a person signs in to with them, and projectors that turn their records into Messages

## Big picture

There are two harnesses, each with its own records and its own idea of a session: Claude Code for a Claude account, and OpenCode for every other, such as ChatGPT, Grok or a key. This package does not put one shape over them. It gives each as its own Effect Service, typed in that harness's words, so nothing the harness can do is out of reach. What is common to them lives beside them, in `src/agent/`: `makeAgent` wraps one harness Service value in the same `Agent` interface, with one input (setup, policy, model), one stream of events to store, background jobs, and every request held for the person ([docs/agent.md](docs/agent.md)). Anything richer, such as Claude's context usage or OpenCode's compaction, stays on the harness Service itself, the same instance the Agent drives.

Every Service is made as a plain value, `makeClaude` or `makeOpenCode`, which starts nothing until first used and takes `home`, the harness's own config folder, so two sign-ins of one harness can run side by side. It has the same few verbs where its harness can do them: `run`, `fork` and `send` stream a Run, first `Started` with the harness's native id and last `Ended`; `send` queues behind the Run in progress, or with `mode: 'steer'` joins it where the harness steers; `respond` and `cancel` reach the live instance; `stopJob` stops a background job; `watch` and `live` show the instance, and `listen` gives what happens outside a Run. The native id is the only id. A router keeps at most one live instance per id, starts one on demand and lets it go after `linger`, never while a job runs. The rest of each Service is what that harness alone can answer: context usage, rate limits, models, past sessions and more. The harnesses keep nothing on disk.

An app that lets a person add accounts uses [`./accounts`](src/accounts/README.md): what an account can be of, signing in to one, its models and what is left of its plan, and an Agent on it. It picks the harness and the folder each account lives in, so the app keeps only the two words of an `Account`.

How the parts fit together is in [docs/story.md](docs/story.md). The source is grouped by kind: every harness lives under `src/harness/` and is exported under `./harness/*`, so other kinds, such as speech, can sit beside it later. The harness folders share no code and import nothing from each other. The rules they follow are in [docs/contract.md](docs/contract.md).

Beside them, `src/projection/` turns stored records into one kind of Message, and Messages into a chat a UI draws. Its projectors import only each harness's `contract/` types.

## Install

```sh
pnpm add @kestack/ai-toolkit effect
```

- `effect`: every Service, Stream and error is an Effect value. The package is built on Effect 4.1.

Claude Code is the computer's own `claude`, which `./accounts` can install and update. OpenCode needs no program: it runs in-process through `@opencode/sdk`. Node 24 or newer.

With npm, OpenCode also needs one copy of Effect, or some of its calls fail: its SDK pins an older one. Add this to your `package.json`, beside `effect` in its `dependencies`. pnpm needs nothing.

```json
{
  "overrides": {
    "effect": "$effect"
  }
}
```

## Exports

Each harness is one Service in three subpaths: the Service and its errors, `/real` for `make<Name>` and `layer` over the real harness, and `/fake` for the same over recordings. Their tables are in each harness's README.

| Subpath                                                                                                      | What it does                                                               |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| [`./accounts`](src/accounts/README.md), `./accounts/real`                                                    | The accounts a person adds: sign-in, models, limits, and an Agent on each. |
| [`./harness/claude`](src/harness/claude/README.md), `./harness/claude/real`, `./harness/claude/fake`         | Claude Code through the Claude Agent SDK.                                  |
| [`./harness/opencode`](src/harness/opencode/README.md), `./harness/opencode/real`, `./harness/opencode/fake` | OpenCode v2, hosted in-process by `@opencode/sdk/effect`.                  |
| [`./agent`](src/agent/README.md)                                                                             | One interface over either harness: chat, ask, hold requests, jobs.         |
| [`./projection`](src/projection/README.md)                                                                   | From stored records to a chat ready to draw.                               |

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

- `makeAgent(yield* makeOpenCode())` gives the same `agent`; nothing after it changes.
- `claude` and `agent` share one instance and one config folder.

### Chat on an account the person added

```ts
import { Effect } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { accountsLayer } from '@kestack/ai-toolkit/accounts/real';

const program = Effect.gen(function* () {
  const accounts = yield* Accounts;
  const chatgpt = yield* accounts.place('openai', []);

  const signingIn = yield* accounts.signIn(chatgpt);
  yield* show(signingIn.link, signingIn.code);
  yield* signingIn.ended;

  const agent = yield* accounts.open(chatgpt);
  return yield* agent.start({ cwd: '/work/repo', prompt: 'Fix the build.' });
}).pipe(
  Effect.scoped,
  Effect.provide(
    accountsLayer({
      folder: '/data/accounts',
      path: Effect.succeed(process.env.PATH ?? ''),
    }),
  ),
);
```

- `place` says where a new account goes, beside the ones in its second argument. The app stores what it gives back.
- The same `agent` comes back for `claude`, with Claude Code behind it.
