# @kestack/ai-toolkit

## 0.0.9

### Patch Changes

- [#184](https://github.com/pkishorez/monorepo/pull/184) [`df06630`](https://github.com/pkishorez/monorepo/commit/df06630180587264db2e681463d02be76e944446) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Breaking**

  - **Breaking:** the harnesses Codex, Antigravity and ACP are gone, with `harness/codex`, `harness/antigravity` and `harness/acp`, and their projectors. For a ChatGPT plan, sign in through OpenCode with the new `accounts`. Records stored by those harnesses no longer read: delete those sessions.
  - **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
  - **Breaking:** the Agent's commands no longer stream: `start` (was `run`), `send` and `fork` give back `{ session, run }`. All that happens comes from one stream, `agent.events`: a `record` to append, or a `session` row to overwrite with its status, open questions and jobs. `watch`, `BATCHING` and the `stream` option are gone. `ask` stays, without its events.
  - **Breaking:** `agent.capabilities` is gone: both harnesses do all of it.
  - **Breaking:** a stored entry has a new shape, `RecordSchema`. `agent.project`, `join`, `isDelta`, `requestId` and each projector's `project` and `one` are gone: `project({ id, record })` makes at most one Message of one record, and `view(messages)` makes a chat ready to draw. `PROJECTION` is the version of the Messages.
  - **Breaking:** every `start`, `send` and `fork` of the Agent uses the settings it is given and the defaults for the rest, never what the session had. On a harness Service, a `send` to a live session uses its settings too, and restarts the harness on the same session when they cannot change in place.

  **Minor**

  - `accounts` is the accounts a person adds: what there is to sign in to, signing in with a link and a code or with a key, each one's models and what is left of its plan, and an Agent on it. `accounts/real` runs Claude on the computer's own Claude Code, which it can install and update, and every other provider on OpenCode, in the same process.
  - `makeOpenCode` takes `files`: where OpenCode puts its own files, instead of in the user's folders. Its Service has `accounts`: the providers it can sign in to, and who is signed in, with their models and limits.
  - Background jobs work: commands and subagents that outlive a reply keep the process alive, are in the session's `jobs`, and end with `stopJob` or `close`. A reply the harness begins by itself when a job ends is a Run like any other. The harness Services have `stopJob`, `close` and `listen`, and Claude's inputs take `background`.
  - `interrupted(session, at)` gives the events that put a stored session at rest after the app restarted.
  - A steer that joined a Run has `joined: true` on `Started`. The Agent keeps a steer that its Run ended without taking, however it ended, as a Run of its own that ended `cancelled`. Claude's Fake drops what it has not read when it is cancelled, as Claude Code does.
  - `OpenCode.send` and `fork` take `prepare`, an Effect run just before their Run starts.
  - `makeClaude` takes `env`: what Claude Code runs with, on top of the env of the program that starts it. A name set to `undefined` is left out.
  - An MCP server with a `url` in `setup.mcp` takes a `callTimeout`: how long the harness waits for one of its tools.
  - `model` takes a `speed`, and each model in a `status` lists its `speeds`, such as Claude's Fast mode.
  - `makeClaude` and `makeOpenCode` of `harness/*/fake` take a `reply`: a program that says words, uses tools, asks several questions at once and fails, told in that harness's own messages. So an app's Fake can run the real `makeAgent`. They wait on Effect's clock, so a test can move it.
  - OpenCode's Messages have the pictures a tool gave back and the ones a prompt came with, as Claude's do.
  - Each of a chat's `agents` says when it last `began`, when it `ended`, and the `error` it failed with. A tool's call says when it `ended`.
  - `QuestionSchema` is exported from `projection`.

  **Patch**

  - `native` adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, where it replaced them.
  - A Claude setup with `defaults: 'none'` no longer has Claude in Chrome.
  - On OpenCode, two sessions in one folder no longer see each other's MCP servers.
  - Words that stream in are saved, and so shown, every 200 ms, where it was every second.
  - An interrupted `ask` cancels its Run.
  - A Claude Code too old for the SDK fails with the version to update to, where it said it did not start.
  - `@kestack/ai-toolkit/agent` can be loaded in a page: it reaches for Node only when it reads a folder of skills.
  - `view` reads only the Messages added since it was last called with the same ones, and an item that did not change stays the same object. The end of every Run looked through the whole chat, so a long one took seconds.

## 0.0.8

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.

## 0.0.7

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `@kestack/ai-toolkit` now runs Claude Code, Codex, OpenCode, Antigravity and any ACP agent. Use each on its own terms, or all but ACP through one Agent.

  **Breaking**

  - Install `effect` `^4.1.5`. `@kestack/kabuki` and `@kestack/std-toolkit` are no longer peers.
  - Import `/harness/claude`, `/codex`, `/opencode`, `/antigravity` or `/acp`, each with a `/real` and a `/fake`. `/contract`, `/harness` and `/harness/fake` are gone.
  - `Harnesses`, `HarnessAccount`, `OneShotPrompt`, `Models`, `projectRaw` and the Raw and Message entity schemas are gone. The package keeps nothing on disk: store the records each Service streams.
  - `/speech` and `/speech/fake` are gone, with no replacement.
  - With npm, OpenCode needs one copy of Effect: add the `overrides` in the README. pnpm needs nothing.

  **Minor**

  - `/agent` is one interface over Claude Code, Codex, OpenCode and Antigravity. `makeAgent` takes one of them and gives `run`, `send`, `fork`, `respond`, `cancel`, `watch`, `ask`, `status` and `capabilities`.
  - A Run is a stream of entries to store as they come. Permissions, questions and plans wait for `respond`; nothing is answered for the person.
  - `status` says whether a harness is installed and signed in, and its version, account, plan and models.
  - `/projection` turns every harness's records into one kind of Message: text, reasoning, tool calls and their results, sub-agents, questions, and the context used.
  - `Claude.about` and `Claude.limits` answer without a session and spend no tokens.

  **Patch**

  - The Claude Agent SDK is a regular dependency, no longer bundled inside.
  - OpenCode takes a Run's own MCP servers, as the others do, and gives them back when it ends. Two Runs in one folder at once share them by name, so give each its own folder.
  - With `linger: 0`, Claude's and Antigravity's process is gone when a Run's stream ends, so the next `send` starts with its own options.

## 0.0.6

### Patch Changes

- [#104](https://github.com/pkishorez/monorepo/pull/104) [`2415978`](https://github.com/pkishorez/monorepo/commit/24159786902051e8ef07399c0f30b26b7212f2b5) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Fixed:** Claude Code's `open` now waits until Claude Code has initialized, as Codex's already did. A Harness Binary that exits at once fails the `open` with the reason, instead of failing the first Turn.

- [#105](https://github.com/pkishorez/monorepo/pull/105) [`eb52902`](https://github.com/pkishorez/monorepo/commit/eb5290287ce446387bececbce96c5002d41a3165) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Images a tool returns, such as a file the agent reads, now come through whole instead of as `[image]`. A `toolResult` Part carries them in `images` (media type and base64 data), and its `output` is just the text.
- Updated dependencies [[`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497)]:
  - @kestack/kabuki@0.0.5
  - @kestack/std-toolkit@0.0.6

## 0.0.5

### Patch Changes

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`5c6af01`](https://github.com/pkishorez/monorepo/commit/5c6af010e18f3f7d371f9c1dbde2724e7502170f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Claude Code and Codex can ask Agent Questions instead of having them declined. An Agent's `questions` lists the open ones; `answer` answers one by Item id, or declines it with null.

  Questions show in the transcript as a `question` tool call and a `questionAnswered` part. `PROJECTION_VERSION` is 5. The fake harness gains `refuseAnswers` and `lateAnswers`.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`68843e3`](https://github.com/pkishorez/monorepo/commit/68843e3f088acd0c41e6a908db5cb62a0f12b5ca) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Renames: a Machine is now a Connection, an App Group a Plugin, and a socket's status its Link.

  - Breaking: every `Machine*` name is `Connection*`, and `machineId` is `connectionId`.
  - Breaking: socket `connection` status is `link` (`linking`, `linked`, `relinking`).
  - Breaking: `AppGroup`, `codeGroup` and `groups` are `Plugin`, `codePlugin` and `plugins`.
  - Breaking: every Connection signs in and registers again.
  - Code's routes are `/c/:connectionId/…`, and its saved Connection list starts empty.

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`c0a5d29`](https://github.com/pkishorez/monorepo/commit/c0a5d290563061ef77b14981674a76f55b697667) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `configFolderOf` says which config folder a Harness Account really uses, as `ConfigFolderInfo`: its own; else, with none, `CLAUDE_CONFIG_DIR` or `CODEX_HOME` from the environment it runs in; else `~/.claude` or `~/.codex`. What runs does not change.

- [#99](https://github.com/pkishorez/monorepo/pull/99) [`2b38583`](https://github.com/pkishorez/monorepo/commit/2b385836246f56ef3e95479760b734534b2930a2) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Turn cut off by Connect stopping is resumed once when Connect starts again.

  - The `turnStarted` Part carries `resumed: true`; `MessageSchema` is at v2, and v1 reads unchanged.
  - The Store's `lastRaw` is `lastTurn`.
  - Code shows "Resumed after Connect restarted".

- [#93](https://github.com/pkishorez/monorepo/pull/93) [`5bbfd47`](https://github.com/pkishorez/monorepo/commit/5bbfd473f4c906faa0eca9636f6d53817a9f0f9f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - A Turn that fails, and Claude Code's models or Skills that cannot be listed, say why: a project folder that no longer exists, a Harness Binary that is missing or cannot run, a lost login, a rate limit, or the exit code and last stderr line; else what the harness said. Before, Claude Code's failures read "Claude Code failed" and Codex's "initialize: codex app-server failed".
- Updated dependencies [[`8b4ff10`](https://github.com/pkishorez/monorepo/commit/8b4ff102bf78eb9bf94125e59b9657baafe0f19e), [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`7bcb8db`](https://github.com/pkishorez/monorepo/commit/7bcb8dbdc934779cae6a86fad96a367c9923e747), [`110f14f`](https://github.com/pkishorez/monorepo/commit/110f14f798dde8057ee65e101325128102968291), [`ff91379`](https://github.com/pkishorez/monorepo/commit/ff91379bba26c81bad7e4fb0325af31bfe9f9b5f)]:
  - @kestack/std-toolkit@0.0.5
  - @kestack/kabuki@0.0.4

## 0.0.4

### Patch Changes

- [#92](https://github.com/pkishorez/monorepo/pull/92) [`3bfd2c8`](https://github.com/pkishorez/monorepo/commit/3bfd2c82dfb21a7819b1c724cd1a32fb55092003) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The harnesses run the Claude Code and Codex the user installed, as one of their logins, and the package ships no agent of its own.

  - Breaking: `HarnessBinaries` is `HarnessAccount`: the `binary` and `configFolder` (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`) one call runs as, so two logins of one harness run side by side. `binaryAt` takes an account, and `Models` asks each account for its own models.
  - Breaking: `@openai/codex` is no longer a dependency; Codex runs `codex` from PATH, and Claude Code no longer falls back to the SDK's own binary. A harness that is not installed says how to install it.
  - The Claude Agent SDK's JavaScript ships in `dist/vendor`, so npm no longer downloads its 270 MB binary.
  - Speech to Text's runtime, `sherpa-onnx-node`, is fetched from the npm registry and checked when Speech to Text is switched on, instead of being a dependency.

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.4
  - @kestack/kabuki@0.0.3

## 0.0.3

### Patch Changes

- [#88](https://github.com/pkishorez/monorepo/pull/88) [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1) Thanks [@kishorenuma](https://github.com/kishorenuma)! - ai-toolkit is now the harness and nothing more: its doors are `contract`, `harness`, `harness/fake`, `speech` and `speech/fake`.

  - Breaking: the engine, the Machine, its CLI and the `api`, `client`, `server` and `machines` doors move to `@kestack/connect`.
  - An Agent is plain Effects (`HarnessSession` is `Agent`, `Titler` is `OneShotPrompt`), with forks, asks, steers, attachments, Skills, Background Jobs and per-login model lists.
  - Text and reasoning stream in sentence-sized chunks, and Claude runs the Claude Code installed on PATH when there is one.
  - Speech to Text runs Parakeet on the Machine, downloaded from Hugging Face.

- Updated dependencies [[`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1), [`71c93f3`](https://github.com/pkishorez/monorepo/commit/71c93f3e7d8c13bb4845fefc70cfb28c58d1d6e1)]:
  - @kestack/kabuki@0.0.3
  - @kestack/std-toolkit@0.0.3

## 0.0.2

### Patch Changes

- Updated dependencies []:
  - @kestack/std-toolkit@0.0.2

## 0.0.1

### Patch Changes

- [`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9) Thanks [@pkishorez](https://github.com/pkishorez)! - Moves to stable Effect 4: the `effect` peer is now `^4.0.0`. ai-toolkit's `makePlaygroundSync` takes `store` instead of `platform`.
- Updated dependencies [[`971ddea`](https://github.com/pkishorez/monorepo/commit/971ddead3dd5c7b16ce1466d878535047e9406d9)]:
  - @kestack/std-toolkit@0.0.1
