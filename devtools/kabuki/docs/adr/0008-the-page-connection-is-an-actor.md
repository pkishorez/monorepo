# The page's line to DevTools is an Actor

**Status:** accepted

The page's line to DevTools changes over time: it chooses where to dial and
under which name, dials, connects, loses DevTools, backs off, is refused, or
waits for a person to take its name back. It was a loop of Effects over a
SubscriptionRef and a Queue that the Overlay wrote to, with no owner, and
every dial that failed read as Taken, so the page waited for a person
forever when DevTools was only down.

- **One Actor owns it: `Tab`.** Its States are what the Link shows: Off,
  Choosing, SwitchedOff, Looking, Connected, Unreachable, Refused, Taken and
  TakenOver. Its Workers choose the target, dial, and wait before the next
  dial. Retry, Change URL, Take over and Use a new name are its Messages.
  Its Story tests hold every State and failure.
- **Its own Runtime.** `makeLink()` makes it, and `connect` attaches the app
  with `Attached` and lets it go with `Detached`. It is not a Child of the
  Overlay: a page dials DevTools with no Overlay, and an Overlay opens with
  no line to DevTools. The Overlay's Link reads it through
  `KabukiSession.link()`, so it reads a remote page's line the same way.
- **Only a live clash is Taken.** A line that never opened is Unreachable,
  dialed again after half a second, doubling up to ten. A line that opened
  and closed dials again at once. A refusal says why: Taken, TakenOver,
  PageOlder or PageNewer. A dial that fails inside DevTools is hung up with
  nothing said, so the page backs off and dials again.
- **The page keeps its name.** DevTools never renames a page, so the old
  `named` call, which could, is gone; `held` only says DevTools holds the
  name, and where to open it.
- **ADR 0001 holds.** The page still serves DevTools' calls over the socket
  it dialed. Effect serves RPCs only through a `SocketServer`, so `answerAt`
  makes one that hands over the one socket; how is in
  [one-socket.md](../one-socket.md).
