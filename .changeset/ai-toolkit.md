---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit` is now Claude Code, Codex, OpenCode, Antigravity and any ACP agent as Effect Services, each typed in its own harness's words, with one live instance per session and a fake for each, plus projectors that turn their records into Messages. It keeps nothing on disk and puts no common shape over the harnesses.

**Breaking**

- The subpaths `/contract`, `/harness`, `/harness/fake`, `/speech` and `/speech/fake` are gone. Import `/harness/claude`, `/harness/codex`, `/harness/opencode`, `/harness/antigravity` or `/harness/acp`, each with its `/real` Layer and its `/fake` Layer over recordings, and `/projection` for Messages.
- `Harnesses`, `HarnessAccount`, `OneShotPrompt`, `Models`, `projectRaw` and the Raw and Message entity schemas are removed. Each Service streams its harness's own records; what is kept of them is the caller's business, and `/projection` turns them into Messages.
- Speech to Text is removed, with no replacement here.
- `@kestack/kabuki` and `@kestack/std-toolkit` are no longer peers; drop them if nothing else needs them.
- The `effect` peer is now `^4.1.5`.

**Minor**

- `/projection`: one `MessageSchema` for every harness, and the projectors `claude`, `codex` and `antigravity` that turn a page of a harness's records into Messages: text, reasoning and streamed chunks, tool calls with a kind and the fields their view needs, their results, a sub-agent's work under its call, questions and approvals a person can answer, the context used and the end of each Run. `join` joins streamed text cut by a page edge.
- A projected Message may hold an `aside` part, a caller's own record of a side question and its answer.
- `Claude.about` and `Claude.limits` answer with no session: the account, version, models, commands, skills, agents and limits, or each plan window's percent used and reset time, as `/usage` shows. Each runs Claude Code in a throwaway folder, writes nothing to `~/.claude/projects` and spends no tokens.
- `Claude.about` gives `account.apiKey`, so Claude Code counts as signed in with an API key.

**Patch**

- The Claude Agent SDK is a regular dependency instead of being vendored inside `dist/vendor`.
- Every export lists a `@kestack/source` condition first, pointing at the TypeScript source, for development in the monorepo. Nothing that does not ask for it changes.
