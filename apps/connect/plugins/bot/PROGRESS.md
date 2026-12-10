# Bot: progress (delete at the end)

## Decisions

- One table `bot`: entities Bot, Session, Entry (raw ai-toolkit entries plus
  Bot's own notes, projected on read), Approval, Settings (favourites).
- Approvals: the harness runs with `policy: ask`. A permission request for a
  call that needs asking stores an Approval row and is answered `deny`
  ("waiting for the person"), so no MCP call is held open. Approve: Bot
  itself makes exactly that call through the gate (the row goes
  approved → called, at most once, persisted before the call), then resumes
  the session with the result. Decline: the session is resumed with "declined".
  Same path live or after a restart.
- Gate (the filter) is code: lists only picked apps' tools, narrows
  `computer`, refuses an unticked app, an unticked Computer, and a call that
  needs approval without an approved row. The real harness reaches it over a
  local HTTP MCP door on 127.0.0.1 with a per-session secret; the fake
  harness calls the gate directly.
- Upstream (Cloud's one MCP): plain JSON-RPC over fetch, with a fresh
  `Plugin.apps.mcp` credential on every request. Fake: an in-memory Cloud with
  two Computers and Video and Todos apps, counting calls.
- Harness service: real = ai-toolkit `makeAgent(makeClaude())`, `tools` set to
  only the web tools a bot allows (none by default), `settingSources: []`,
  `strictMcpConfig`; fake = a scripted agent.
- Schedule: local time of the Computer; `ranFor` keeps the last slot run, so a
  missed slot runs once on waking.

## Done

- Package scaffold.

## Next

- tables.ts, actions.ts, plugin.ts, server services, server tree, tests, UI.
