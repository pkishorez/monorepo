---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit` now runs Claude Code, Codex, OpenCode, Antigravity and any ACP agent. Use each on its own terms, or all but ACP through one Agent.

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
