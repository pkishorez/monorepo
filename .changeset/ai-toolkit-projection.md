---
'@kestack/ai-toolkit': patch
---

A new door, `@kestack/ai-toolkit/projection`: one Message schema for every harness, and the projectors `claude`, `codex` and `antigravity` that turn a page of a harness's records into Messages: text, reasoning and streamed chunks, tool calls with a kind and the fields their view needs, their results, a sub-agent's own work under its call, questions and approvals a person can answer (`answer` makes the harness's own reply), the context used and the end of each Run. `join` joins streamed text cut by a page edge.
