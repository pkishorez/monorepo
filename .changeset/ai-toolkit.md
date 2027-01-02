---
'@kestack/ai-toolkit': patch
---

**Breaking**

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
