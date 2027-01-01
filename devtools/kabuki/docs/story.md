# The story of devtools-kabuki

devtools-kabuki has one job: let someone look inside a running Kabuki app and
move it. Only the tab the app runs in has the Actors' code, so the tab answers
every question itself, through the calls of one Service. DevTools asks
them, in the page or from its server.

## The parts

```text
app.tsx               what an app imports: connect, and the panel inline
program.ts            what a program with no page imports: connectRuntime
devtools.ts           what DevTools imports: the Flows, the routes, KabukiSessions,
                      remoteKabukiSessionLayer
actor-overlay         the app's Flows over it: open or closed, its button and the shortcut
  actor-flows         the Flows: those flagged, all of them, playing one, and putting one
                      together; DevTools places it too
actor-panel           a running app inside out, where a page puts it, in two tabs
  actor-actors        the app's Actors as a tree, the box, and Pick
    actor-instance    one Actor in full: its values, its Workers, its actions
  actor-console       code run in the page, and what it gave back
actor-tab             the page's line to DevTools: where it dials, under which name,
                      and what came of it; its own Runtime, made by makeLink()
services
  kabuki-session      the calls of one Kabuki Session
    real/             answered where the app runs: app (now, time, shapes) for all,
                      and fakes and page for one in a browser
    remote/           answered through the DevTools Server
    fake/             answered by a FakeWorld, for the Overlay's Flows
  flow-notes          which Flows are flagged, how each last went, and the ticks
  page                keeps the Overlay open or closed, and where its button is
server                where a tab and DevTools meet
  http/connect        the server takes a page's dial: token, origin, protocol
  rpc                 the calls on the wire, the dial's URL, and the list of live Kabuki Sessions
  mcp/sessions        the same calls as MCP tools, for an agent: app, fakes, words
  services/kabuki-sessions  the Actor that owns every Kabuki Session, and how
                            the routes, the tools and the Server's own code ask it
```

The top has four parts, where three is the rule: `actor-overlay` and
`actor-tab` are two Runtimes, because a page dials DevTools with no
Overlay, and an Overlay opens with no line to DevTools.

## How they work together

In the page, `fakeApp` and `KabukiPanel` build `KabukiSession` straight on the app and
its FakeWorld, with `inPage`. Nothing is sent anywhere, and what is drawn
over the app asks it directly.

Through DevTools, `connect` attaches the app to the Tab, which chooses where
to dial and under which name, then dials the DevTools Server over one socket
and answers the same `inPage` calls there. The Tab is an Actor: Looking,
Connected, Unreachable while it backs off, Refused when DevTools speaks
another protocol, Taken or TakenOver while it waits for a person, and Off or
SwitchedOff. Why is in
[ADR 0008](./adr/0008-the-page-connection-is-an-actor.md). Serving RPCs over
the one socket a page dialed is a small trick Effect has no word for:
`answerAt`, in [one-socket.md](./one-socket.md).
The server's `Sessions` Actor keeps the tab under its name, Connected while
it answers and Reconnecting for 30 seconds after it stops, and the routes ask
it only through `services/kabuki-sessions`. When the DevTools page or an agent asks something, the server passes the
call down that socket, and the tab answers it with the same `inPage` calls,
through `rpc/session`. In the DevTools page, `remoteKabukiSessionLayer` is a `KabukiSession`
whose calls go to the server, so the same Flows work in both places. Why
the app answers and DevTools asks is in
[ADR 0001](./adr/0001-the-app-serves-devtools-calls.md).

A program does the same with `connectRuntime`, when its env names a DevTools:
its Tab dials that one, and answers the `inProgram` calls.

The Flows and the panel read and move the app only through `KabukiSession`. What
each shows is in [overlay.md](./overlay.md). Which Flows an agent flagged comes from
`flow-notes`: a fake page reads the `flows.json` beside it, which DevTools writes as
it builds.

## The doors

A part uses only the parts below it. The doors are the ones the Kabuki
preset opens:

- **`services/kabuki-session/contract`**: the Flows and the panel ask through it, and
  the server answers through it.
- **`server/rpc/contract`** and each group's `contract/`: what the tab, the
  server and the DevTools page agree on, such as the path, the dial's URL,
  the protocol and how a value is printed.
- **`shape.ts`**, **`shared`**, **`view/shared`**: an Actor's Shape,
  selectors and drawing pieces, read by its Children.

`monoverse.json` adds one restriction: the server and the services never
import React.

## Where a change goes

| A change like this                           | goes here                                       |
| -------------------------------------------- | ----------------------------------------------- |
| Another call                                 | `services/kabuki-session`, `server/rpc/session` |
| The Flows show one more thing                | `actor-overlay/children/actor-flows`            |
| What is known of a Flow from outside the app | `services/flow-notes`                           |
| A row of the Actors shows one more thing     | `actor-panel/children/actor-actors`             |
| An Actor in full shows one more thing        | `actor-actors/children/actor-instance`          |
| The Console does more                        | `actor-panel/children/actor-console`            |
| How the Flows open over the app              | `actor-overlay`                                 |
| A new MCP tool                               | `server/mcp/sessions`                           |
| Kabuki Sessions are named another way        | `actor-tab`, `server/services/kabuki-sessions`  |
| How a page dials, or backs off               | `actor-tab`                                     |
| Who may dial                                 | `server/http/connect`                           |
