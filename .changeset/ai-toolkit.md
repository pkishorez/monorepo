---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit` now offers Claude Code, Codex, OpenCode, Antigravity and any ACP agent as Effect Services. Each is typed in its own harness's terms, with one live instance per session and a fake for each. Projectors turn their records into Messages. The package keeps nothing on disk and puts no common shape over the harnesses.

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
