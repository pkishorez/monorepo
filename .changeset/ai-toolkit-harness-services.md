---
'@kestack/ai-toolkit': patch
---

`@kestack/ai-toolkit` is now Claude Code, Codex, OpenCode, Antigravity and any ACP agent as Effect Services, each typed in its own harness's words, with one live instance per session and a fake for each. It keeps nothing on disk and has no common shape over the harnesses.

**Breaking**

- Every old subpath is gone: `/contract`, `/harness`, `/harness/node`, `/harness/fake`, `/speech`, `/speech/node` and `/speech/fake`. Import `/harness/claude`, `/harness/codex`, `/harness/opencode`, `/harness/antigravity` or `/harness/acp`, each with its `/real` and `/fake`.
- Raw records and their projection to Messages, `Harnesses`, `HarnessAccount`, `HarnessHost`, `OneShotPrompt`, `Models` and Speech to Text are removed. Each Service streams its harness's own records; what is kept of them, and how they are drawn, is the caller's business.
- `@kestack/kabuki` and `@kestack/std-toolkit` are no longer peers.
