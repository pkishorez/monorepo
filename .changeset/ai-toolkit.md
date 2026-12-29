---
'@kestack/ai-toolkit': patch
---

**Breaking:** the Agent's commands no longer stream. `start` (was `run`), `send` and `fork` give back `{ session, run }`, and all that happens comes from one stream, `agent.events`: a `record` to append, or a `session` row to overwrite with its status, open questions and jobs. `watch`, `BATCHING` and the `stream` option are gone. `ask` stays, without its events.

**Breaking:** a stored entry has a new shape, `RecordSchema`; `agent.project`, `join`, `isDelta`, `requestId` and each projector's `project` and `one` are gone. `project({ id, record })` makes at most one Message of one record, and `view(messages)` makes a chat ready to draw: text, tools with results, questions, subagents, jobs and queued prompts. `PROJECTION` is the version of the Messages.

**Breaking:** every `start`, `send` and `fork` of the Agent uses the settings it is given and the defaults for the rest, never what the session had. On a harness Service, a `send` to a live session uses its settings too: `Claude.send` changes the model, effort and permission mode in place and restarts Claude Code on the same session when its `cwd` or other `options` differ, and `Codex.send` with another `config` or instructions, and `Antigravity.send` with other flags, MCP servers or folder, restart and fail while a Run is in progress. `OpenCode.send` and `fork` take `prepare`, an Effect run just before their Run starts.

Background jobs work: commands and subagents that outlive a reply keep the process alive, are in the session's `jobs`, and end with `stopJob` or `close`. A reply Claude Code or OpenCode begins by itself when a job ends is a Run like any other. The harness Services have `stopJob`, `close` and `listen`, and Claude's inputs take `background`.

`interrupted(session, at)` gives the events that put a stored session at rest after the app restarted.

Antigravity forks, from the last reply. A steer that joined a Run has `joined: true` on `Started`. An interrupted `ask` cancels its Run. A Codex start that hangs can be interrupted, and `cancel` works from `Started` on. `native` adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, where it replaced them. A Claude setup with `defaults: 'none'` no longer has Claude in Chrome.

Codex's protocol types are those of Codex 0.177.3, from 0.164.0. **Breaking:** the server request `currentTime/read` is gone from `ServerRequests`, as Codex dropped it.

`makeClaude` takes `env`: what Claude Code runs with, on top of the env of the program that starts it. A name set to `undefined` is left out.

`makeCodex` takes a name set to `undefined` in its `env`, which is left out, and a Codex Agent's `status` fails with why when Codex is there and does not start, where it said it was not installed.

A Claude Code too old for the SDK fails with the version to update to, where it said it did not start.

An MCP server with a `url` in `setup.mcp` takes a `callTimeout`: how long Claude Code and Codex wait for one of its tools.
