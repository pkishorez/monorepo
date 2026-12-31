# The story of devtools-kabuki

devtools-kabuki has one job: let someone look inside a running Kabuki app and
move it. Only the tab the app runs in has the Actors' code, so the tab answers
every question itself, through the calls of one Service. The Inspector asks
them, in the page or from DevTools.

## The parts

```text
app.tsx               what an app imports: connect, the Overlay, and the Inspector inline
program.ts            what a program with no page imports: connectRuntime
devtools.ts           what DevTools imports: the Inspector, the routes, KabukiSessions,
                      remoteKabukiSessionLayer
actor-overlay         DevTools over the app: open or closed, a card or whole, its button and the shortcut
  actor-link          what the Tab says of the page, and Retry, Change URL, Take over
  actor-inspector     what DevTools shows, in four tabs; DevTools places it too
    actor-actors      the app's Actors as a tree, the box, and Pick
      actor-instance  one Actor in full: its values, its Workers, its actions
    actor-fake-mode   what only an app on fakes has: its two Children, one shown
      actor-flows     its Flows: their steps, playing one, and putting one together
      actor-fakes     every Fake as it is now, with its controls
    actor-console     code run in the page, and what it gave back
actor-panel           the Inspector alone, where a page puts it
actor-tab             the page's line to DevTools: where it dials, under which name,
                      and what came of it; its own Runtime, made by makeLink()
services
  kabuki-session      the calls of one Kabuki Session
    real/             answered where the app runs: app (now, time, shapes) for all,
                      and fakes and page for one in a browser
    remote/           answered through the DevTools Server
    fake/             answered by a FakeWorld, for the Overlay's Flows
  page                keeps the Overlay open or closed, its width and its tab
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

In the page, `KabukiDevtools` builds `KabukiSession` straight on the app and
its FakeWorld, with `inPage`. Nothing is sent anywhere, and the Inspector over
the app asks it directly.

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
whose calls go to the server, so the same Inspector works in both places. Why
the app answers and DevTools asks is in
[ADR 0001](./adr/0001-the-app-serves-devtools-calls.md).

A program does the same with `connectRuntime`, when its env names a DevTools:
its Tab dials that one, and answers the `inProgram` calls.

`makeLink()` makes the Tab's Runtime: given to both `connect` and
`KabukiDevtools`, `connect` attaches the app to it, and the Overlay's Link
reads it through `KabukiSession.link()` and sends it what a person asks.

The Inspector reads and moves the app only through `KabukiSession`. Its
three Children are its tabs: Actors, fake mode, which draws both Play and
Fakes, and the Console. The Overlay always holds the Inspector, hidden while
closed, as a card or beside the header that says whether DevTools sees the app. What each shows is
in [inspector.md](./inspector.md).

## The doors

A part uses only the parts below it. The doors are the ones the Kabuki
preset opens:

- **`services/kabuki-session/contract`**: the Inspector asks through it, and
  the server answers through it.
- **`server/rpc/contract`** and each group's `contract/`: what the tab, the
  server and the DevTools page agree on, such as the path, the dial's URL,
  the protocol and how a value is printed.
- **`shape.ts`**, **`shared`**, **`view/shared`**: an Actor's Shape,
  selectors and drawing pieces, read by its Children. The Inspector's
  `shared` holds the forms and the tabs; its `view/shared`, the actions and
  fields an Actor in full and a Fake both draw.

`monoverse.json` adds one restriction: the server and the services never
import React.

## Where a change goes

| A change like this                    | goes here                                                  |
| ------------------------------------- | ---------------------------------------------------------- |
| Another call                          | `services/kabuki-session`, `server/rpc/session`            |
| A row shows one more thing            | `actor-inspector/children/actor-actors`                    |
| An Actor in full shows one more thing | `actor-actors/children/actor-instance`                     |
| A form takes a new kind of field      | `actor-inspector/shared/form.ts`, `view/shared/fields.tsx` |
| Play or Fakes shows one more thing    | `actor-fake-mode/children/actor-play`, `actor-fakes`       |
| The Console does more                 | `actor-inspector/children/actor-console`                   |
| How DevTools opens over the app       | `actor-overlay`                                            |
| A new MCP tool                        | `server/mcp/sessions`                                      |
| Kabuki Sessions are named another way | `actor-tab`, `server/services/kabuki-sessions`             |
| How a page dials, or backs off        | `actor-tab`                                                |
| Who may dial                          | `server/http/connect`                                      |
