# @kestack/connect-plugin-bot

The bot Plugin: bots the User makes, each with its own instructions, apps and schedule, run by Claude on their own Computers, asking before they remove or overwrite anything

## Big picture

A bot is a name, instructions, the apps it may use and, if the User wants,
a time each day or each weekday. Bot runs it with the Claude Code installed
and signed in on the Computer, and talks to other Plugins only through
Connect's one MCP, with a fresh `Plugin.apps` Credential on every request.
It is the only Plugin with `reach: 'all'`; why, and why it asks first, is
in [ADR 0051](../../docs/adr/0051-only-bot-calls-apps-and-asks-first.md).
The words are in [../../CONTEXT.md](../../CONTEXT.md).

Claude gets no shell, no files and no settings from disk: `--tools` is empty
unless the bot may search or read the web, and its one MCP server is a local
door on 127.0.0.1 with a secret made for that one turn. Claude takes the
secret as an argument, so other programs the User runs can see it while
the turn lasts; it opens nothing but that bot's ticked apps. Behind the door a gate
lists only the ticked apps' tools, narrows `computer` to the ticked
Computers, and refuses anything else. A tool marked `destructiveHint` in an
app set to "Ask me" is never called by Claude: its permission request
becomes an Approval row and the turn ends. Approving makes exactly that
call, once, then carries the session on; declining carries on without it.
Both work the same after a restart, or when the User answers before the
turn has ended.

A link shared from another app on the phone opens Bot's list: the User
picks a bot, adds words if they like, and sends it. When a bot needs the
User while Connect is in the background, the phone says so.

The server is a headless Kabuki tree: `Bot` (Opening, Open or Failed) keeps
every bot, session and approval in its `bot` table and starts each bot on
its schedule, a missed run once on waking; one `Session` Child runs each
running session. Entries are stored raw and projected to messages on read.
The UI is a second tree, `Bots`, with one `Rows` Child per Computer, so the
Inbox, the bots and their sessions show every Computer together
(`shows: 'all'`). While one is away, only what is on it fades.

## Usage

### Test it

```sh
pnpm -F @kestack/connect-plugin-bot test
```

- `tests/server.test.ts`: a scheduled bot starts on time, waits for an
  approval across a restart, then makes the call exactly once; declining
  goes on without it; stopping a waiting session keeps it stopped; a missed
  schedule runs once.
- `tests/gate.test.ts`: over the real door, an unticked app, an unticked
  Computer and an unapproved call are refused; an approved call goes
  through once; a wrong secret or a browser Origin is turned away.
- `tests/harness.test.ts`: the argv real Claude gets (no tools but the
  `apps` server and the web tools a bot allows), and `claude` found on a
  thin PATH.
- `server/actor-bot/tests/stories.test.ts` and
  `ui/actor-bots/tests/stories.test.ts` play every Story: the server on a
  disk that is slow or broken, Claude slow or signed out, the Cloud away;
  the UI on two fake Computers, each running the real server in memory.

### Check it before a Release

```sh
pnpm -F @kestack/connect-plugin-bot check
```

- It type-checks bot, runs its tests, builds `dist/package/`, and checks
  the new `tables.json` against the last build.
