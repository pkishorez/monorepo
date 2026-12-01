---
'@kestack/connect-plugin-bot': patch
---

A bot Chat may search the web and read web pages, through Claude Code's `WebSearch` and `WebFetch`, still with no files and no shell. `Chat` has `web: { search, fetch }`, set by `Create` and by the new `SetWeb`; a `Create` that names none, and a Chat stored before, has both on. The system prompt says which web tools Claude has, to treat what it reads there as untrusted, and to ask the User before an MCP changes anything once it has read the web. The chat's sheet is now "Tools", with a Web group of two checkboxes first and the MCPs after it, and the new-chat sheet the same; a web search or a page read shows in the thread as a sentence. The fake agent shows a web search and a markdown answer.
