---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit/agent` gives one interface over Claude Code, Codex, OpenCode and Antigravity: ask a question in a folder and get the answer, with every request held for the person.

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
