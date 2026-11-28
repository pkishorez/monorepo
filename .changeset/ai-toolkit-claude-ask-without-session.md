---
'@kestack/ai-toolkit': patch
---

`Claude.about` and `Claude.limits` answer questions about Claude Code with no session. Each starts Claude Code in a throwaway folder, asks, and removes the folder, with nothing written to `~/.claude/projects` and no tokens spent. `about` gives the account, version, models with their capabilities, commands and skills, agents and limits; `limits` gives each plan window's percent used and reset time, as `/usage` shows. Both answer in small typed shapes, checked with an Effect Schema, built only from the fields the SDK documents.

**Breaking**

- `Claude.initialization` and `StartInput`'s required `cwd` are gone: use `about`, whose `cwd` is optional.
- A custom `ClaudeDriver` must give `scratch`, and its `Control` must give `usage`.
