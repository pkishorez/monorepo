# @kestack/ai-toolkit/harness/antigravity

The Antigravity CLI (`agy`) as one Effect Service in the Agent Client Protocol's own types, with one `agy acp` process per live session and a fake that replays recordings.

## Big picture

`Antigravity` follows the [harness contract](../../../docs/contract.md). Each live session runs its own `agy acp`, spoken to over ACP on stdio with `@agentclientprotocol/sdk`, initialized with `elicitation: { form: {} }` so agy can ask questions. `run` is `session/new` (its `sessionId` is `Started`; `systemPrompt` goes to `_meta.antigravity.systemPrompt.append`), `send` goes to the live session or starts a process that calls `session/resume`, which replays nothing. Its `mode` is `queue` (the default: a `send` during a Run waits its turn, `Queued`) or `steer`: during a Run in progress, its prompt joins that Run ahead of anything queued, and its stream is that Run, from its `Started` to its `Ended`; otherwise it runs as `queue` does. A steer uses only `prompt`; `config`, `flags` and `session` apply when it runs as its own Run. A Run's `config` values are sent with `session/set_config_option` before its prompt: `model`, `thought_level` (`low` to `xhigh`) and `mode` (`default`, `accept-edits`, `auto`, `plan`). Every `session/update` of a Run is a `Record`; `session/request_permission` and `elicitation/create` are `Requested`, answered by `respond` with that method's own response. `connection(session)` is the raw ACP connection of a live session. The Service's `harness` is `'antigravity'`.

Harness methods: `initialize`, `about` and `listSessions` (`session/list`, every session of the profile unless `cwd` is given) start a short-lived `agy acp` per call. `about` is what a status needs: `initialize` (`agentInfo.version`, `authMethods`) and the `session/new` answer in the current folder (`configOptions` `model` and `thought_level`, `models`, and the tier in `_meta.antigravity.tier`), whose session it closes at once; `session` is missing when agy answers `session/new` with `Authentication required` (code `-32000`), that is signed out. With agy missing, `about` and every other call fail `AntigravityError` whose `cause` is a `PlatformError` with reason `NotFound`; making the Service never fails. `setConfigOption` and `closeSession` need the live session and fail `NotLive` without one. The advertised commands (`/goal`, `/compact`, `/schedule`, skills...) come in `available_commands_update` and live on `Live.commands`; run one by sending its text as a prompt. `prompt` is a one-shot `agy --print --output-format json`, kept only for `--json-schema` structured output, which ACP lacks. `usage` is `agy usage --json` (agy 1.5.22 or newer): the quota left per group of models that share it, each bucket with its `window` (`weekly`, `5h`), `remaining_fraction` and `reset_time`; it fails `AntigravityError` when signed out, on an older agy, or for a sign-in with no quota (API key, Agent Platform). agy gives no account email anywhere.

Limits set by agy 1.5.17:

- No `fork`: `session/fork` is "Method not found".
- A steer is a second `session/prompt`. agy answers the running prompt `end_turn` at once and carries on under the new one, commands and subagents untouched. That answer is the `Steered` element (agy echoes no user message), not the end of the Run, which ends with the last prompt's answer.
- agy does not queue prompts; the Service does.
- `cancel` is `session/cancel`: the prompt answers `cancelled`, running commands are killed, pending requests are answered `cancelled`, and the process stays up.
- Permission options are `allow`, `deny` and sometimes `allow_always`; a security warning may sit in an option's `_meta` key `agy.security.warning`. A permission whose tool call id starts with `interaction_` is a choice question.
- A question is a form with `q1` as a `oneOf` and a free-text `q1_other`. Answer `q1` with the choice's `const` (`"2"`), not its title: a title reads as skipped.
- A finished background command or timer can wake the agent with no prompt open. Those `session/update`s belong to no Run: they come from `listen` as `Out`, and show on `watch(session)` as `Live.update`, the latest one. A short background command was seen to hold its prompt open instead.
- `flags` (`--add-dir`, `--agent`, `--gemini-dir`, `--app-data-dir`, `--sandbox`...) are per process, as are the folder and MCP servers: a `send` that names other ones restarts agy on the same session, or fails with `AntigravityError` while a Run is in progress. Left out, a live session keeps its own.
- Each first prompt costs about 15k input tokens of system prompt, cached afterwards.
- The sign-in is not in a folder: on macOS it is the login keychain item `gemini` / `antigravity`, found through `HOME`. The real `home` option is passed as `--gemini-dir` to every `agy acp` (settings, conversations and app data, which default to `antigravity-cli` inside it), so the sign-in stays shared. `agy --print` has no `--gemini-dir`, so `prompt` ignores `home`.

Background work: agy has no switch for its background commands and timers and does not report them, so there are no jobs. They stop with the process, after `linger`.

In its `default` mode agy asks before a command but writes files in the folder without asking (seen in 1.6.0).

The fake replays the recording whose name equals the prompt's first text, or the first one. A recorded request waits for `respond`. A second prompt ends the first with `end_turn`, as agy does. An `{ exit: true }` step ends the fake process; a recording's `after` updates come once its prompt has answered, as a wake-up would. `agent` holds the fixed answers: `initialize`, the session's modes, config options and `_meta`, commands, `session/list` and the `prompt` result. `signedIn: false` makes `session/new` answer `Authentication required`.

## Install

See the [top README](../../../README.md). The real Layer needs `@effect/platform-node`, and the `agy` CLI on `PATH`, signed in, by the first call.

## Exports

### `@kestack/ai-toolkit/harness/antigravity`

| Export             | What it does                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `Antigravity`      | The Service: the session verbs, `connection`, `setConfigOption`, `closeSession`, `about`, `usage` and the one-shots. |
| `AntigravityError` | The error for a process that cannot start or a request agy refuses before any Run.                                   |
| `NotLive`          | The error for a call that needs a live session when there is none.                                                   |

### `@kestack/ai-toolkit/harness/antigravity/real`

| Export            | What it does                                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `makeAntigravity` | The Service over the real agy, in the caller's `Scope`: runs `binary` (default `agy`) with `home` as its Gemini folder, lingering 30 seconds by default. With `linger: 0` agy is gone when a Run ends, so the next `send` starts it with its own MCP servers. |
| `layer`           | `makeAntigravity` as the Layer for `Antigravity`.                                                                                                                                                                                                             |

### `@kestack/ai-toolkit/harness/antigravity/fake`

| Export            | What it does                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| `makeAntigravity` | The whole Service without agy, in the caller's `Scope`, replaying `recordings` at `pace` and answering from `agent`. |
| `layer`           | `makeAntigravity` as the Layer for `Antigravity`.                                                                    |
| `recordings`      | The Runs the e2e test captured: `create`, `send`, `resumed`, `permission`, `steer`, `steered`, `question`, `cancel`. |
| `agent`           | The recorded fixed answers: `initialize`, session modes, config options and tier, commands, sessions.                |

## Usage

### Run a prompt, allow a command, steer it

```ts
import { Effect, Stream } from 'effect';
import { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import * as AntigravityReal from '@kestack/ai-toolkit/harness/antigravity/real';

const text = (value: string) => [{ type: 'text' as const, text: value }];

const program = Effect.gen(function* () {
  const agy = yield* Antigravity;
  let id = '';
  yield* agy
    .run({
      session: { cwd: '/tmp/work', mcpServers: [] },
      config: [
        { configId: 'model', value: 'gemini-4-hydrogen' },
        { configId: 'thought_level', value: 'low' },
      ],
      prompt: text('Use run_command to run: sleep 5 ; then reply done'),
    })
    .pipe(
      Stream.runForEach((out) => {
        if (out._tag === 'Started') id = out.session;
        if (
          out._tag === 'Requested' &&
          out.request.method === 'session/request_permission'
        )
          return agy
            .respond(id, out.request.id, {
              outcome: { outcome: 'selected', optionId: 'allow' },
            })
            .pipe(
              Effect.andThen(
                agy
                  .send({
                    session: { sessionId: id, cwd: '/tmp/work' },
                    prompt: text('Reply steered instead'),
                    mode: 'steer',
                  })
                  .pipe(Stream.runDrain, Effect.forkChild),
              ),
            );
        if (out._tag === 'Ended') return Effect.log(out.status);
        return Effect.void;
      }),
    );
}).pipe(Effect.provide(AntigravityReal.layer()));
```

- `run` starts `agy acp` in `cwd`, calls `session/new`, sets the config, then prompts.
- The permission is `Requested` and stays on `Live.requests` until `respond` answers it.
- The steering `send` streams the Run it joined: one `Steered` where agy took it, then a single `Ended` for both prompts.
- Sent while the session is idle or not live, the same `send` runs as its own Run.

### Test without agy

```ts
import * as AntigravityFake from '@kestack/ai-toolkit/harness/antigravity/fake';

const layer = AntigravityFake.layer({ linger: '100 millis', pace: '5 millis' });
```

- The fake shares the router and instance code and only swaps the driver, so queueing, steer, cancel, linger and process death behave as with agy.
- `AI_TOOLKIT_E2E=1 vitest run src/harness/antigravity` rewrites the recordings from the real agy.
