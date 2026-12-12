# @kestack/ai-toolkit

## 0.0.7

### Patch Changes

- [#166](https://github.com/pkishorez/monorepo/pull/166) [`4c3359c`](https://github.com/pkishorez/monorepo/commit/4c3359ce3639c6672e1016711875301fd269555f) Thanks [@kishorenuma](https://github.com/kishorenuma)! - `@kestack/ai-toolkit/agent` gives one interface over Claude Code, Codex, OpenCode and Antigravity: ask a question in a folder and get the answer, with every request held for the person.

  - Every harness is made as a plain value: `makeClaude`, `makeCodex`, `makeOpenCode` and `makeAntigravity`, from `/real` or `/fake`. Each starts nothing until first used and takes `home`, the harness's own config folder. `layer(options)` stays for apps that want the Service tag.
  - `makeAgent(client)` wraps one of those values: `run`, `send` (queue or steer), `fork`, `respond`, `cancel`, `watch`, `ask`, `status` and `capabilities`. The input is the folder, the prompt, and optionally `setup` (only the given skills and MCP servers, with `defaults: 'none'`), `policy` (`ask`, `edits`, `auto` or `full`, and `plan`), `model`, `stream`, and `native`, the harness's own options, typed for that harness.
  - `status` says whether the harness is installed and signed in, its version, account, plan and models with their efforts. Anything only one harness knows, such as limits, stays on that harness's Service, the same value the agent drives.
  - Every agent method fails with `NoSession`, `NoRequest`, `Unsupported` or `Failed`.
  - A Run is a stream of entries, `{ v: 1, harness, session, at, event }`, to store as they come. Harness records stay unchanged inside `Record` entries.
  - Streamed text comes as `Text` batches, by default every 200 words or 5 seconds. The batches of a block always add up to its whole text; a mismatch is a `Drift` entry.
  - Permissions, questions, plans and MCP elicitations wait for `respond` and close as `Answered` or `Expired`; nothing is answered for the person.
  - `projection.agent.project` turns one stored entry into at most one Message that never changes. Messages gain `answered`, `expired` and `unknown` parts, and a chunk's `offset`.
  - `/projection` adds `opencode`, and every projector gains `one` and `question`.
  - Codex gains `about`, OpenCode gains `info` and `integrations`, and Antigravity gains `about` and `usage` (its quota left, from `agy usage --json`).

  **Breaking**

  - Every harness Service: `create` is now `run`, and a session is named `session` instead of `id` in inputs, parameters, `Started` and `Live`.
  - OpenCode's `run` takes its session options as `options`, and `defaults: 'none'` on `makeOpenCode` replaces building a clean host by hand.
  - `Claude.respond` takes a `ClaudeAnswer`, and `ClaudeRequest` is a tool request or an MCP elicitation. Claude Code no longer declines MCP elicitations by itself: they are requests. `onElicitation` is no longer a Claude option.
  - The Claude projector's "always" now keeps a rule for the session only, instead of every suggestion as given.

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - `@kestack/ai-toolkit` now offers Claude Code, Codex, OpenCode, Antigravity and any ACP agent as Effect Services. Each is typed in its own harness's terms, with one live instance per session and a fake for each. Projectors turn their records into Messages. The package keeps nothing on disk and puts no common shape over the harnesses.

  **Breaking**

  - Import `/harness/claude`, `/harness/codex`, `/harness/opencode`, `/harness/antigravity` or `/harness/acp` instead of `/contract`, `/harness`, `/harness/fake`, `/speech` and `/speech/fake`, which are gone. Each harness has a `/real` Layer and a `/fake` Layer that plays back recordings.
  - Use `/projection` to get Messages.
  - Stop using `Harnesses`, `HarnessAccount`, `OneShotPrompt`, `Models`, `projectRaw` and the Raw and Message entity schemas. They are removed.
  - Store harness records yourself if you need them. Each Service streams its harness's own records, and the caller decides what to keep.
  - Remove any use of Speech to Text. It is gone, with no replacement here.
  - Drop `@kestack/kabuki` and `@kestack/std-toolkit` if nothing else needs them. They are no longer peers.
  - Install `effect` `^4.1.5`.

  **Minor**

  - `/projection` gives one `MessageSchema` for every harness.
  - The projectors `claude`, `codex` and `antigravity` turn a page of a harness's records into Messages. They cover:
    - text, reasoning and streamed chunks
    - tool calls, with a kind and the fields their view needs, and their results
    - a sub-agent's work, under its call
    - questions and approvals a person can answer
    - the context used, and the end of each Run
  - `join` joins streamed text that a page edge cut in two.
  - A projected Message may hold an `aside` part: the caller's own record of a side question and its answer.
  - `Claude.about` answers without a session. It gives the account, version, models, commands, skills, agents and limits.
  - `Claude.limits` answers without a session. It gives each plan window's percent used and reset time, as `/usage` shows.
  - `Claude.about` and `Claude.limits` each run Claude Code in a throwaway folder. They write nothing to `~/.claude/projects` and spend no tokens.
  - `Claude.about` gives `account.apiKey`, so Claude Code counts as signed in when it uses an API key.

  **Patch**

  - The Claude Agent SDK is now a regular dependency instead of being bundled inside `dist/vendor`.
  - Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing changes for code that does not ask for it.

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
