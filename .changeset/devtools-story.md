---
'@kestack/devtools': patch
---

DevTools' code is one tree with no exception: the command puts every Tool's
server together in `cli/tools.ts` and hands them to `serve`, and Lotel holds the
Preferences service, its only user. How the parts fit together is in
`docs/story.md`. The command, its flags, the MCP tools and every endpoint are
unchanged.
