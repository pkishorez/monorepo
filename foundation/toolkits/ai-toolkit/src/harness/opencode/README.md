# @kestack/ai-toolkit/harness/opencode

OpenCode 2 as one Effect Service, hosted in-process by its own Effect SDK, typed in OpenCode's words, with one live instance per session and a fake that replays real recordings.

## Big picture

`makeOpenCode` gives the Service as a plain value, and `layer` the same as a Layer. It starts one OpenCode host with `@opencode/sdk/effect`'s `OpenCode.create`, on first use rather than when made, so a host that cannot start fails that first call with `OpenCodeError` and the next call tries again. The SDK runs OpenCode in the same process: its server routes answer through an in-memory `fetch`, with no listener and no network hop, and the installed `opencode2` binary is not used. That one host serves every session, and the router keeps one live instance per session id on top of it. `run` makes a session (its id is `Started { session }` before any prompt) and prompts it; `send` prompts an existing one, after any Run in progress (`mode: 'queue'`, the default); `fork` is OpenCode's own fork of `session` `before` a message; `cancel` is OpenCode's interrupt, and fails `OpenCodeError` when OpenCode refuses it. The rules every harness follows are in [the harness contract](../../../docs/contract.md).

`send` with `mode: 'steer'` joins the Run in progress instead of waiting: it prompts with OpenCode's `delivery: 'steer'`, skipping anything queued, and streams the Run it joined from its start. The steer's inbox message comes back as `Steered` where OpenCode delivers it. Only the prompt is used then. `send` and `fork` take `prepare(session)`, an Effect run just before their own Run starts, for `update`, `switchModel` or `switchAgent`, since OpenCode keeps those on the session. With no live instance, or none running, it is a plain `send`, so it always works. OpenCode delivers every prompt as `steer` by default, and a steer that reaches a session that has just gone idle starts a new execution, so a Run with a steer not yet delivered lasts until that steer is delivered and its execution ends.

Records are the host's events for that session, unchanged. `permission.asked` and `form.created` (OpenCode's questions) come as `Requested`; `respond` answers with OpenCode's own reply, `{ decision, message? }` for a permission or `{ answer }` for a form. An MCP server's elicitation is a form OpenCode files under the session `global`, not under the session that called the tool, with only the folder in its `location`. Such a form, and its `form.replied` or `form.cancelled`, is taken by a Run in progress whose session is in that folder, and `respond` answers it as `global` in that folder, the one reply OpenCode takes for it. OpenCode says nothing more about which session asked, so two sessions running in one folder at once both get the form, and the first answer settles it for both. A Run ends on the first `session.execution.succeeded`, `failed` or `interrupted` after its own prompt was delivered, as `completed`, `failed` or `cancelled`. OpenCode gives no final result and no fork point of its own at the end of a Run, so `Ended` has neither; fork takes the id of the message to fork `before`.

The Service also answers, per call, with OpenCode's own inputs and outputs: `sessions`, `session`, `messages`, `message`, `context`, `diff`, `compact`, `revert`, `unrevert`, `commitRevert`, `update`, `remove`, `switchModel`, `switchAgent`, `permissions`, `forms`, `providers`, `models`, `defaultModel`, `agents`, `commands`, `skills`, `config`, `mcp`, `usageLimits`, `integrations` (each provider integration and its `connections`: a stored credential with its label, or an environment variable) and `info` (the host's `version`, the SDK's own). `addMcp` adds an MCP server to a folder until its Scope closes, and returns once OpenCode has connected to it. OpenCode keeps servers by folder and name, so two sessions running in one folder at once share them: give each its own folder. `client` is the SDK's whole client, for everything else. `harness` is `'opencode'`, and `clean` says the host was made with `defaults: 'none'`.

`home` points one host at its own folder: OpenCode reads its global config (`opencode.json`, `AGENTS.md`, skills) from it, through the SDK's `config.directory`, and keeps its database, and so its credentials, in `opencode.db` there. OpenCode's data, cache and state folders stay where `XDG_*` put them when the SDK loads, unless `files` is given. `defaults: 'none'` leaves out the user's settings: the global config comes from an empty folder made for the host and removed with it, and project config and Claude config and instructions are off. `files` moves the rest: OpenCode's data, cache, state and config folders go there instead of the user's own. OpenCode reads those once, as it loads, so the first host of a process decides for all. `host` takes the SDK's own options and wins over all three.

`accounts` are the accounts one host holds, one for each provider: `providers` lists what it can sign in to, `signIn` gives a page to open and a code that goes one way or the other, `useKey` takes a key instead, and `signedIn`, `models` and `limits` tell who it is, what it may use and what is left of its plan. OpenCode gives no limits for a provider it cannot ask; `limits` is then null.

Limits set by OpenCode and its SDK. The host keeps its database in memory unless `home` or `host.database.path` names a file; only a file database imports the credentials in OpenCode's `auth.json` (read from the user's own data folder when the database is new, even under `home`), so with the default only the free OpenCode models are there, and they have a usage limit. Do not point it at the database a running `opencode2` service uses: the SDK and that binary are different versions. OpenCode has background work of its own (background shell and subagent jobs, `session.background`, automations, background compaction, cache warming); it lives in the host, which lives as long as the Layer, not the instance, so no switch is used. Its shell and subagent jobs keep the instance alive: `listen` tells their start and end, and gives the Run OpenCode begins by itself when one ends; `stopJob` stops one, and `close` all. The SDK's `.d.ts` files use extensionless relative imports, so under `moduleResolution: nodenext` OpenCode's types collapse to `any`; with `bundler` resolution they are exact.

## Install

See the [top README](../../../README.md).

## Exports

### `@kestack/ai-toolkit/harness/opencode`

| Export          | What it does                                                  |
| --------------- | ------------------------------------------------------------- |
| `OpenCode`      | The Service tag, keyed `@kestack/ai-toolkit/OpenCode`.        |
| `NotLive`       | Tagged error when a session has no live instance.             |
| `OpenCodeError` | Tagged error when OpenCode cannot start or refuses a request. |

### `@kestack/ai-toolkit/harness/opencode/real`

| Export         | What it does                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `makeOpenCode` | The Service as a scoped value: one in-process OpenCode host, started on first use, given `home`, `files`, `defaults`, `host` and `linger`. |
| `layer`        | `makeOpenCode` as a Layer of `OpenCode`.                                                                                                   |

### `@kestack/ai-toolkit/harness/opencode/fake`

| Export         | What it does                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `makeOpenCode` | The whole Service without OpenCode, as a scoped value: a Run replays the recording named by its prompt text, or the first, with fresh ids.                             |
| `layer`        | `makeOpenCode` as a Layer of `OpenCode`.                                                                                                                               |
| `recordings`   | The recordings saved from the real OpenCode: `create`, `send`, `fork`, `permission` and `cancel` by the e2e test, and `elicitation`, an MCP form filed under `global`. |
| `methods`      | The fixed answers of the harness-specific methods, recorded by the e2e test.                                                                                           |

In the fake, a requested permission or form waits for `respond` and goes on once `respond` has returned, `cancel` ends the Run `cancelled`, a recording with no end ends its Run `failed` the way a lost host would, and the harness-specific methods answer from the `methods` option or the recorded `methods`. `defaults` only sets `clean`.

## Usage

### Answer a permission and steer the Run

A session that must ask before using the shell. The Run waits at `Requested`; a `send` with `mode: 'steer'` joins it, and the answer lets it go on. Lifted from [opencode.e2e.test.ts](tests/opencode.e2e.test.ts).

```ts
import { Effect, Stream } from 'effect';
import { OpenCode, type SessionID } from '@kestack/ai-toolkit/harness/opencode';
import * as OpenCodeReal from '@kestack/ai-toolkit/harness/opencode/real';

const program = Effect.gen(function* () {
  const opencode = yield* OpenCode;
  let id: SessionID | undefined;
  return yield* opencode
    .run({
      options: {
        location: { directory: '/work/repo' },
        model: { providerID: 'google', id: 'gemini-3.5-flash-lite' },
        permissions: [{ action: 'shell', resource: '*', effect: 'ask' }],
      },
      prompt: { text: 'Use the shell tool to run: echo hi.' },
    })
    .pipe(
      Stream.tap((out) =>
        out._tag === 'Started'
          ? Effect.sync(() => (id = out.session))
          : out._tag === 'Requested' && out.request.type === 'permission.asked'
            ? opencode
                .send({
                  session: out.request.data.sessionID,
                  prompt: { text: 'Also say: steered' },
                  mode: 'steer',
                })
                .pipe(
                  Stream.runDrain,
                  Effect.forkChild,
                  Effect.andThen(
                    opencode.respond(
                      out.request.data.sessionID,
                      out.request.data.id,
                      {
                        decision: 'once',
                      },
                    ),
                  ),
                )
            : Effect.void,
      ),
      Stream.runCollect,
    );
});

Effect.runPromise(
  program.pipe(
    Effect.provide(OpenCodeReal.layer({ home: '/tmp/opencode-home' })),
  ),
);
```

- `OpenCodeReal.layer` starts one host on first use; every session of the program shares it.
- The Run stays at `Requested` until `respond`; `Live.requests` holds the request meanwhile.
- `Steered` comes where OpenCode delivers the steer, and `Ended` is always last.
- The steer's own stream is the same Run, read from its start.

### Test without OpenCode

The fake runs the same router on recorded events. A recording named by the prompt text is replayed, so `permission` waits for an answer. Lifted from [opencode.test.ts](tests/opencode.test.ts).

```ts
import { Deferred, Effect, Fiber, Option, Stream } from 'effect';
import { OpenCode, type SessionID } from '@kestack/ai-toolkit/harness/opencode';
import * as OpenCodeFake from '@kestack/ai-toolkit/harness/opencode/fake';

const program = Effect.gen(function* () {
  const opencode = yield* OpenCode;
  const started = yield* Deferred.make<SessionID>();
  const fiber = yield* opencode.run({ prompt: { text: 'permission' } }).pipe(
    Stream.tap((out) =>
      out._tag === 'Started'
        ? Deferred.succeed(started, out.session)
        : Effect.void,
    ),
    Stream.runCollect,
    Effect.forkChild,
  );
  const id = yield* Deferred.await(started);
  const live = yield* opencode.watch(id).pipe(
    Stream.filter((now) => now.requests.length > 0),
    Stream.runHead,
  );
  const request = Option.getOrUndefined(live)?.requests[0];
  if (request?.type === 'permission.asked') {
    yield* opencode.respond(id, request.data.id, { decision: 'once' });
  }
  return yield* Fiber.join(fiber);
});

Effect.runPromise(program.pipe(Effect.provide(OpenCodeFake.layer())));
```

- Each Run gets fresh session, message and request ids.
- `linger` is an option on both doors; the default is 30 seconds.
- `OpenCodeFake.layer({ recordings, methods })` swaps in your own recordings and fixed answers.
