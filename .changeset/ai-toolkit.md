---
'@kestack/ai-toolkit': patch
---

**Breaking:** a `send` to a live session now uses the settings it is given, where it kept those the session started with. `Claude.send` restarts Claude Code on the same session when its `cwd` or `options` differ, so leaving `options` out now means the defaults. `Codex.send` with another `config` or other instructions, and `Antigravity.send` with other flags, MCP servers or folder, restart too, and fail while a Run is in progress.

The Agent's `send` and `fork` apply `policy`, `plan`, `model` and `instructions` on OpenCode, which ignored them, and a `send` with a policy without `plan` leaves plan mode on Codex. `OpenCode.send` and `fork` take `prepare`, an Effect run just before their Run starts.

A steer the harness runs as its own Run is followed by the Agent as one, so its requests can be answered and it can be cancelled. In every harness that steers, `Started` has `joined: true` on a steer that joined.

An interrupted `ask` cancels its Run. A Codex start that hangs can be interrupted. `cancel` works from `Started` on, and returns when Claude Code does not answer.

`native` adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, where it replaced them.
