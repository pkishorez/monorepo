# A page hears a Computer on a live line instead of asking

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). A page reads its Live line through the Hub, which reads `/p/<plugin>/c/<computer>/live`, not from its own door.

> Changes how often the lines of [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md) are used. The lines and who may call along them stand.

Nothing in Connect told a page that something had changed, so every page
asked. Each open app asked its door every 15 seconds, and once a minute for
its Version; the Hub asked twice every 5 seconds; each Computer sent a
Heartbeat every 15 seconds. Each ask was a Worker request that also asked the
Auth Worker who was asking. One person with ten apps open eight hours a day
made about 2.5 million requests a month, nearly all answered "nothing new".

**A Computer tells, on a line that stays open.** `POST /plugins/<plugin>/live`
on the CLI answers NDJSON: what the Computer reports of that Plugin now, then
again on each change, with an empty line every 15 seconds to show it is
there. `/plugins/connect/live` tells of every Plugin, for the Hub. No Plugin
can be named `connect`. It is a Forward like any other, signed and through the
Worker: an app reads `/c/<computer>/live` on its own door, the Hub
`/rpc/live/<computer>` on its own origin. The Browser still learns no Tunnel
URL and no key. The Worker pays for one request however long the line is open.

**A page asks Cloud once, then only with a reason.** It asks again when a
live line shows its answer is out of date (another Version, a Plugin Cloud did
not list), when someone comes back to the page, after a change it made, and
every 5 minutes while it is on screen in case none of these happened. Each ask
that does not settle it waits longer than the one before. A page nobody is
looking at asks nothing. While the Hub shows the command that connects a
Computer, it asks every 5 seconds.

**What the line says wins.** A Computer whose line is live is online, with the
Status the line gave; one whose line does not open is offline, whatever its
last Heartbeat said. A line that breaks is opened once more before the page
says so, since a deploy of Cloud or a moved Tunnel breaks it.

**The Heartbeat slows to 5 minutes.** It still goes at once when the Tunnel,
the Key or a Plugin changes, and within 15 seconds after the Computer wakes or
one that could not be sent. Cloud counts a Computer online for 11 minutes
after one. A CLI that stops says its Tunnel is gone.

**Cloud asks a Computer to report.** A Computer learns what to run from the
answer to its Heartbeat, so a change in the Hub would now wait minutes. Cloud
sends the Computers it is for a signed `POST /plugins/connect/report`, waiting
at most two seconds. A Computer that does not answer learns at its next
Heartbeat.

**Cloud asks the Auth Worker over a service binding**, not its public address,
so a sign-in check is no longer a second billed request.

## Considered options

- **The page talks to the Tunnel itself**, with a key Cloud gives it:
  rejected. It saves little once nothing polls, and it gives the Browser a
  Tunnel URL and a key. It stays open if real traffic, not polling, ever
  becomes the cost.
- **Named tunnels**: rejected. A thousand are free, and each one after that
  is paid for every month.
- **A line read with `GET`**, server-sent events among them: rejected. A Quick
  Tunnel holds back the body of a `GET`, whatever its content type, and does
  not tell the CLI when the reader leaves. Tried on a real one, a `POST`
  passes each line as it comes and closes with its reader.
- **A Durable Object per User that pushes to pages**: rejected for now. It
  is another thing that holds state, to learn what the Computer already
  knows.

## Consequences

- No new line and no new caller (ADR 0041, ADR 0043). `mayCall` has one more
  door, `live`: You to any Plugin, a Plugin to itself, the Bot to none.
- A Computer that loses power or sleeps can look online to Cloud for up to 11
  minutes. A page sees it on its live line within a minute. Cloud serves an
  app's UI and lists its tools from the next Computer when the newest does not
  answer; a tool call to the sleeping one fails saying so.
- A new Computer shows up in the Hub within 5 minutes, or when someone comes
  back to it, unless the Hub is showing the command that connects one.
- A CLI without the live line answers 401, which Cloud turns into 409. The
  page then trusts Cloud's answer, as it did before.
- A Version already published bundles the kit it was built with, so it goes on
  asking every 15 seconds until its next Version.
