# @kestack/ai-toolkit/harness/claude

Claude Code as one Effect Service, through the Claude Agent SDK, typed in the SDK's own words, with one live process per session and a fake.

## Big picture

`Claude` follows the [harness contract](../../../docs/contract.md). Each live session is one SDK `query()` in streaming-input mode; a Run is one pushed user message and every record until Claude Code answers it. Records, requests (`canUseTool`'s and `onElicitation`'s arguments), answers (`PermissionResult` or `ElicitationResult`) and options (`Options`, minus `abortController`, `canUseTool`, `continue`, `cwd`, `forkSession`, `onElicitation`, `resume`, `resumeSessionAt` and `sessionId`, which the toolkit owns) are the SDK's types. `run` picks the session id itself (`sessionId`), so `Started` comes at once; `send` resumes (`resume`) when no process is live; `fork` resumes with `forkSession`, a fresh `sessionId`, and `resumeSessionAt` set to the `at` of an `Ended`, the last main-thread message uuid of that Run. `send`'s `mode` is `queue` (the default: wait behind a Run in progress) or `steer`: join the Run in progress, pushed with `priority: 'next'`, ahead of anything queued, and stream that Run from its start. With no Run in progress, live or not, a steer runs like any `send`.

It runs the Claude Code the user installed: `claude` on `PATH`, or the `executable` option, or `pathToClaudeCodeExecutable`. It never falls back to the copy bundled in the SDK's platform package. `makeClaude` and `layer` never fail and start nothing: with none installed, each call that starts Claude Code, `about` included, fails with `ClaudeError` (`Claude Code is not installed: …`).

The `home` option is a Claude Code config folder in place of `~/.claude`: it is set as `CLAUDE_CONFIG_DIR` in the env of every process the toolkit starts, `about` and `limits` included, and `process.env` is never changed. The SDK's session functions (`listSessions` and the rest) read `CLAUDE_CONFIG_DIR` from the toolkit's own process, so with a `home` each one runs in a short-lived Node process with that env instead; given a `sessionStore`, they run in place. A fresh `home` is signed out: `about().account` has `email`, `organization`, `plan` and `apiKey` all `null`, and `limits().available` is false.

What Claude Code does, found by running it (Claude Code 2.1.332, SDK 0.3.309):

- **Steer echo.** Claude Code echoes a pushed user message only when started with `--replay-user-messages`, which the SDK does not pass, so the toolkit adds it to `extraArgs`. Every pushed message then comes back as an `SDKUserMessageReplay` (`isReplay: true`, our own `uuid`): the Run's prompt right after `system/init` (kept as a `Record`), and a steer (`priority: 'next'`) right after the tool result Claude was waiting on, before its next assistant message, where it took it. That echo is `Steered`. The `result` lists every message it answered in `user_message_uuids`; a steer that comes too late runs as its own turn with its own result, and the Run lasts until that one too.
- **Background work is off unless asked for.** With `background: true` on the input, background commands and subagents are jobs: they keep the process alive, `listen` tells their start and end, `stopJob` stops one, and Claude Code begins a Run of its own when one ends. While a job runs, a `send` whose settings need a restart fails. Without it the process gets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, and all runs inside the Run; the e2e test checks it.
- **Cancel** is `interrupt({ cancelQueued: true })` (the runtime takes the argument, the typings do not say so). Claude Code answers with an `error_during_execution` result and the Run ends `cancelled`; with no result within 10 seconds of the answer, or no answer for 10 seconds, it ends anyway.
- **Requests.** `canUseTool` is never called under `bypassPermissions`. An MCP server's elicitation is a request too (`{ elicitation, options: { requestId } }`), held until `respond` answers it with an `ElicitationResult`; without the toolkit's `onElicitation`, Claude Code would decline every one by itself. A Run that ends, or a stop, answers an open elicitation `cancel`. `AskUserQuestion` is a request like any other, answered with `{ behavior: 'allow', updatedInput: { ...input, answers: { [question]: label } } }`. A request's id is the SDK's `options.requestId`.
- **Asking without a session.** `about` and `limits` start Claude Code, ask, and stop it. Given no `cwd`, they run in a throwaway folder made under the system temp folder and removed after, so `about().commands` then lists only built-in, user and plugin commands and skills. They pass `persistSession: false` and send no message, so nothing is written to `~/.claude/projects` and no tokens are spent. `about` asks one process twice (`initializationResult`, then usage); `limits` asks only for usage.
- **Typed answers.** `about` and `limits` answer in the toolkit's own small shapes, built only from fields the SDK documents and checked with an Effect Schema before they are returned: a flag Claude Code leaves out is `false`, an empty hint is `null`, a reset time is a `Date`. An answer in a shape the Schema does not accept fails with `ClaudeError`.
- **Usage is experimental.** Limits come from the SDK's `usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET` (with `skipBehaviors`), the data behind `/usage`; the SDK says it may change or go in any release. Each window's `used` is a percent, 0 to 100. Limits come only with a claude.ai sign-in; with an API key, Bedrock or Vertex, `available` is false and `windows` is empty.
- **Options are per process.** A Run whose `cwd` or `options` differ from those its live process started with restarts Claude Code on the same session, when its turn comes; the same ones reuse it. Functions and in-process MCP servers are compared by reference, so keep one value rather than making it anew for each `send`. `plan` is applied again when the session has left it. A restart forgets the permissions given for the session, and cannot reopen one run with `persistSession: false`. `setModel`, `setPermissionMode` and `applyFlagSettings` change a live process without a restart. A steer uses only its `prompt`.

## Install

See the [contract](../../../docs/contract.md); this subpath needs `@anthropic-ai/claude-agent-sdk` and `effect`, and Claude Code installed and signed in.

## Exports

### `@kestack/ai-toolkit/harness/claude`

| Export                     | What it does                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Claude`                   | The Service tag, keyed `@kestack/ai-toolkit/Claude`.                                                                                                 |
| `Claude.harness`           | The harness's name, `'claude'`.                                                                                                                      |
| `Claude.run`               | Starts a session and its first Run; `Started` first, `Ended` last.                                                                                   |
| `Claude.fork`              | Starts a new session from another one, at an `Ended`'s `at` or its end, and runs its first Run.                                                      |
| `Claude.send`              | Runs a prompt on a session: live, resumed, queued, or with `mode: 'steer'` joining the Run.                                                          |
| `Claude.respond`           | Answers a pending request: a `PermissionResult` for a tool, an `ElicitationResult` for an elicitation.                                               |
| `Claude.cancel`            | Interrupts the Run in progress.                                                                                                                      |
| `Claude.stopJob`           | Stops one background job.                                                                                                                            |
| `Claude.close`             | Ends a live session's process and its jobs.                                                                                                          |
| `Claude.listen`            | Streams what happens outside the caller's Runs: jobs, Runs Claude began, a process gone.                                                             |
| `Claude.watch`             | Streams a live session's `Live` state until its process stops.                                                                                       |
| `Claude.live`              | Every live session's `Live` state now.                                                                                                               |
| `Claude.about`             | Claude Code's account (with `apiKey`, where an API key in use comes from), version, models, commands and skills, agents and limits, with no session. |
| `Claude.limits`            | Only the plan limits: each window's percent used and reset time, and extra usage.                                                                    |
| `Claude.contextUsage`      | A live session's context window usage by category.                                                                                                   |
| `Claude.mcpServerStatus`   | A live session's MCP servers and their status.                                                                                                       |
| `Claude.setModel`          | Changes a live session's model.                                                                                                                      |
| `Claude.setPermissionMode` | Changes a live session's permission mode.                                                                                                            |
| `Claude.applyFlagSettings` | Merges settings into a live session's flag settings.                                                                                                 |
| `Claude.listSessions`      | Lists saved sessions, of one folder or all.                                                                                                          |
| `Claude.sessionInfo`       | Reads one saved session's summary.                                                                                                                   |
| `Claude.sessionMessages`   | Reads a saved session's messages.                                                                                                                    |
| `Claude.listSubagents`     | Lists the subagents a saved session ran.                                                                                                             |
| `Claude.subagentMessages`  | Reads one subagent's messages.                                                                                                                       |
| `Claude.renameSession`     | Sets a saved session's title.                                                                                                                        |
| `Claude.tagSession`        | Sets or clears a saved session's tag.                                                                                                                |
| `Claude.deleteSession`     | Deletes a saved session.                                                                                                                             |
| `ClaudeError`              | Claude Code could not start, or refused a call.                                                                                                      |
| `NotLive`                  | No process is live for the session.                                                                                                                  |

### `@kestack/ai-toolkit/harness/claude/real`

| Export       | What it does                                                                                                                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `makeClaude` | The `Claude` Service as a plain value in a Scope, with `linger` (default 30 seconds; with 0 the process is gone when a Run's stream ends, so the next `send` starts one with its own options), the `executable` to run, its `home`, and `env`, what it runs with on top of this program’s own env. |
| `layer`      | The `Claude` Layer of `makeClaude`, with the same options.                                                                                                                                                                                                                                         |

### `@kestack/ai-toolkit/harness/claude/fake`

| Export       | What it does                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------- |
| `makeClaude` | The `Claude` Service without Claude Code, as a plain value in a Scope, replaying recordings. |
| `layer`      | The `Claude` Layer of the fake `makeClaude`; same routing as the real one.                   |
| `recordings` | The Runs the e2e test recorded from the real Claude Code.                                    |
| `answers`    | The fixed answers of the harness-specific methods, recorded the same way.                    |

## Usage

### Steer a Run in progress

A `send` with `mode: 'steer'` while a Run is in progress joins it: its stream is that Run's, from `Started`, and the message comes back as `Steered` right where Claude Code took it.

```ts
import { Effect, Stream } from 'effect';
import { Claude } from '@kestack/ai-toolkit/harness/claude';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';

const program = Effect.gen(function* () {
  const claude = yield* Claude;
  let session = '';
  let steered = false;
  return yield* claude
    .run({
      cwd,
      prompt:
        'Use the Bash tool to run `sleep 3; echo one`. Then reply with the output.',
      options: { model: 'haiku' },
    })
    .pipe(
      Stream.tap((out) => {
        if (out._tag === 'Started') session = out.session;
        if (steered || out._tag !== 'Record' || out.record.type !== 'assistant')
          return Effect.void;
        steered = true;
        return claude
          .send({
            session,
            cwd,
            prompt: 'Also end your reply with the word BANANA.',
            mode: 'steer',
          })
          .pipe(Stream.runDrain, Effect.forkChild);
      }),
      Stream.runCollect,
    );
});

Effect.runPromise(program.pipe(Effect.provide(ClaudeReal.layer())));
```

- The steer's own stream is the same Run, from `Started` to the same `Ended`; its `result` is the SDK's `result` record, listing both message uuids.
- With no Run in progress, the same `send` simply runs, resuming the session if it is not live.
- A reader that stops early does not stop the Run; only `cancel` does.

### Answer a permission request

```ts
claude
  .run({
    cwd,
    prompt: 'Create note.txt containing: hi',
    options: { model: 'haiku' },
  })
  .pipe(
    Stream.tap((out) =>
      out._tag === 'Requested'
        ? claude.respond(session, out.request.options.requestId, {
            behavior: 'allow',
            updatedInput: out.request.input,
          })
        : Effect.void,
    ),
  );
```

- The request is also in `Live.requests` while it waits; it drops when the Run ends or the process stops.

### Test without Claude Code

`ClaudeFake.layer` replays the recording named by the prompt text, else the first one; a recorded request waits for `respond`.

```ts
import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';

const outs =
  yield * claude.run({ cwd, prompt: 'permission' }).pipe(Stream.runCollect);
// ...
program.pipe(Effect.provide(ClaudeFake.layer({ linger: '5 seconds' })));
```

- Ids are made fresh on every replay; `send`, queueing, steering, `cancel` and `linger` behave as with the real Layer.
- A recording entry `{ exit: 'why' }` makes the fake process die there, to test a Run that ends `failed`; `{ wait: ms }` pauses the replay there, to stream as a real Run does.
