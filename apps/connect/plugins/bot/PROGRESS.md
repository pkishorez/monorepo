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

- Server tree: root `Bot` (Opening → Open | Failed) keeps rows in its model,
  operations write the table then send; one `Session` child per running
  session runs one turn. `server/serve.ts` is `botServer(services)` (tests
  and fake mode pass fakes; a services layer giving the table overrides the
  kit's, which is how tests restart over the same table);
  `server/index.ts` is the real default.

## Done

- Package scaffold; tables, actions, plugin; services (upstream, harness,
  door) real and fake.
- Server tree and entry. Tests: tables; `server.test.ts` (schedule on time,
  approval across restart then exactly one call, decline goes on, missed
  schedule once); `gate.test.ts` (over the real door: unticked app, unticked
  Computer, unapproved call refused; approved call once; secret, Origin).

## Next

- Harness tools proof test (argv / system init); Stories for every State and
  failure + stories test; kabuki review.
- UI: Inbox, bot, session, new bot; fake-mode dev page; screenshots.
- README, changeset, lint/test/ke-connect check, bundling + claude discovery,
  one real Claude run.
