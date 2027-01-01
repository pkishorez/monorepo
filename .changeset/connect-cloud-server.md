---
'@kestack/connect-cloud-server': patch
---

**Minor**

- The first release to production: Cloud knows a User's Computers and Apps, and tells each Computer what to run.
- One Computer is primary: the first one connected, until the User chooses another. A Computer can be stopped, started again, and removed once stopped.
- Cloud tells each Computer how to reach the User's others, so they use each other's Apps directly.
- An AI you use, such as Claude or Codex, may use the Apps on your Computers: it connects to `/mcp`, and you sign in and choose whether it may only see or also change things. It shows an App's own cards, when it draws MCP Apps.
- Cloud lists who may call each part of it, and lets in no one else.
- Of a Local App, Cloud keeps its id, name, icon, description and folder. Its code never comes to Cloud.
- Cloud says when a Computer is starting, for as long as three minutes after it was last heard.
- Updating Connect updates its official Apps with it, and an App can still be updated on its own.
- Cloud keeps your favourite models for the Assistant, in order, so they are on every device: each of one Computer and account, with how it thinks.
