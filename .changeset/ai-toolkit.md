---
'@kestack/ai-toolkit': patch
---

**Breaking**

- **Breaking:** install `effect` `^4.2.2`, from `^4.1.5`.
- **Breaking:** the Agent's commands no longer stream: `start` (was `run`), `send` and `fork` give back `{ session, run }`. All that happens comes from one stream, `agent.events`: a `record` to append, or a `session` row to overwrite with its status, open questions and jobs. `watch`, `BATCHING` and the `stream` option are gone. `ask` stays, without its events.
- **Breaking:** a stored entry has a new shape, `RecordSchema`. `agent.project`, `join`, `isDelta`, `requestId` and each projector's `project` and `one` are gone: `project({ id, record })` makes at most one Message of one record, and `view(messages)` makes a chat ready to draw. `PROJECTION` is the version of the Messages.
- **Breaking:** every `start`, `send` and `fork` of the Agent uses the settings it is given and the defaults for the rest, never what the session had. On a harness Service, a `send` to a live session uses its settings too, and restarts the harness on the same session when they cannot change in place. For Codex and Antigravity that fails while a Run is in progress.
- **Breaking:** the server request `currentTime/read` is gone from Codex's `ServerRequests`, as Codex dropped it.

**Minor**

- Background jobs work: commands and subagents that outlive a reply keep the process alive, are in the session's `jobs`, and end with `stopJob` or `close`. A reply the harness begins by itself when a job ends is a Run like any other. The harness Services have `stopJob`, `close` and `listen`, and Claude's inputs take `background`.
- `interrupted(session, at)` gives the events that put a stored session at rest after the app restarted.
- Antigravity forks, from the last reply.
- A steer that joined a Run has `joined: true` on `Started`. The Agent keeps a steer that its Run ended without taking, cancelled or failed, as a Run of its own that ended `cancelled`. Claude's Fake drops what it has not read when it is cancelled, as Claude Code does.
- `OpenCode.send` and `fork` take `prepare`, an Effect run just before their Run starts.
- `makeClaude` takes `env`: what Claude Code runs with, on top of the env of the program that starts it. In its `env` and in `makeCodex`'s, a name set to `undefined` is left out.
- An MCP server with a `url` in `setup.mcp` takes a `callTimeout`: how long Claude Code and Codex wait for one of its tools.
- `model` takes a `speed`, and each model in a `status` lists its `speeds`: Claude's Fast mode, and Codex's service tiers.
- `makeClaude`, `makeCodex` and `makeAntigravity` of `harness/*/fake` take a `reply`: a program that says words, uses tools, asks questions and fails, told in that harness's own messages. So an app's Fake can run the real `makeAgent`. They wait on Effect's clock, so a test can move it.
- Codex's protocol types are those of Codex 0.177.3, from 0.164.0.

**Patch**

- `native` adds to the MCP servers, plugins, config and permission rules of `setup` and `policy`, where it replaced them.
- A Claude setup with `defaults: 'none'` no longer has Claude in Chrome.
- Words that stream in are saved, and so shown, every 200 ms, where it was every second.
- An interrupted `ask` cancels its Run. A Codex start that hangs can be interrupted, and `cancel` works from `Started` on.
- `Codex.watch` shows a session as `ready` before its Run says `Ended`, so a reader that looks right after a Run no longer finds it `running`.
- A Codex Agent's `status` fails with why when Codex is there and does not start, where it said it was not installed.
- A Claude Code too old for the SDK fails with the version to update to, where it said it did not start.
- Antigravity's `Ended` has its own type for its `result`, `Answered`, with the token counts agy sends.
- `@kestack/ai-toolkit/agent` can be loaded in a page: it reaches for Node only when it reads a folder of skills.
