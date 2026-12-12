# The story of devtools-kabuki

devtools-kabuki has one job: let someone look inside a running Kabuki app and
move it. Only the tab the app runs in has the Actors' code, so the tab answers
every question itself, through ten calls. The Inspector asks them, in the page
or from DevTools.

## The parts

```text
app.tsx               what an app imports: connect, and the Inspector beside it
devtools.ts           what DevTools imports: the Inspector, the routes, remote
actor-inspector       the panel: one Board of the app's Instances, over its Timeline
  actor-instance      one Instance whole, and the Messages it takes
  actor-world         the app's Fakes, and their controls
  actor-stories       the app's Stories, as a tree to play
services
  kabuki-session      the ten calls, answered in the page or through the server
server                where a tab and DevTools meet
  http/connect        the tab dials the DevTools Server, and the server accepts it
  rpc                 the ten calls on the wire, and the list of live Kabuki Sessions
  mcp/sessions        the same calls as MCP tools, for an agent
  services/registry   the Kabuki Sessions connected now
```

## How they work together

In the page, `connect` builds `KabukiSession` straight on the app and its
FakeWorld, with `inPage`. Nothing is sent anywhere, and the Inspector beside
the app asks it directly.

Through DevTools, `connect` also dials the DevTools Server over one socket.
The server's `registry` keeps the tab under a unique name while the socket is
open. When the DevTools page or an agent asks something, the server passes the
call down that socket, and the tab answers it with the same `inPage` calls,
through `rpc/session`. In the DevTools page, `remote` is a `KabukiSession`
whose calls go to the server, so the same Inspector works in both places. Why
the app answers and DevTools asks is in
[ADR 0001](./adr/0001-the-app-serves-devtools-calls.md).

The Inspector reads and moves the app only through `KabukiSession`. Its three
Children each read one more thing: an Instance, the Fakes, the Stories. What
it draws is in [inspector.md](./inspector.md).

## The doors

A part uses only the parts below it. The doors are the ones the Kabuki
preset opens:

- **`services/kabuki-session/contract`**: the Inspector asks through it, and
  the server answers through it.
- **`server/rpc/contract`** and each group's `contract/`: what the tab, the
  server and the DevTools page agree on, such as the path and how a value is
  printed.
- **`logic/shared`**, **`view/shared`**: the Inspector's Shape, selectors and
  drawing pieces, read by its Children.

`monoverse.json` names no other door and no exception. It adds one
restriction: the server and the services never import React.

## Where a change goes

| A change like this                         | goes here                                       |
| ------------------------------------------ | ----------------------------------------------- |
| An eleventh call                           | `services/kabuki-session`, `server/rpc/session` |
| A card shows one more thing                | `actor-inspector/view`                          |
| The Actions form takes a new kind of field | `actor-inspector/children/actor-instance`       |
| A Fake's control takes a payload           | `actor-inspector/children/actor-world`          |
| A new MCP tool                             | `server/mcp/sessions`                           |
| Kabuki Sessions are named another way      | `server/http/connect`                           |
