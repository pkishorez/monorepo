---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit/agent` is one `Agent` Service over Claude Code, Codex, OpenCode and Antigravity: ask a question in a folder and get the answer, with every request held for the person.

- `run`, `send` (queue or steer), `fork`, `respond`, `cancel`, `watch`, `capabilities` and `ask` take one input: the harness, the folder, the prompt, and optionally `setup` (only the given skills and MCP servers, with `defaults: 'none'`), `policy` (`ask`, `edits`, `auto` or `full`, and `plan`), `model` and `stream`.
- A Run is a stream of entries, `{ v: 1, harness, session, at, event }`, to store as they come. Harness records stay unchanged inside `Record` entries.
- Streamed text comes as `Text` batches, by default every 200 words or 5 seconds. The batches of a block always add up to its whole text; a mismatch is a `Drift` entry.
- Permissions, questions, plans and MCP elicitations wait for `respond` and close as `Answered` or `Expired`; nothing is answered for the person.
- `capabilities(harness)` says what each harness can do, including what a clean setup can leave out.
- `projection.agent.project` turns one stored entry into at most one Message that never changes. Messages gain `answered`, `expired` and `unknown` parts, and a chunk's `offset`.
- `/projection` adds `opencode`, and every projector gains `one` and `question`.

**Breaking**

- `Claude.respond` takes a `ClaudeAnswer`, and `ClaudeRequest` is a tool request or an MCP elicitation. Claude Code no longer declines MCP elicitations by itself: they are requests. `onElicitation` is no longer a Claude option.
- The Claude projector's "always" now keeps a rule for the session only, instead of every suggestion as given.
