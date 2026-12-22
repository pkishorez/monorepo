# Answering over the socket a page dialed

The page serves DevTools' calls, as
[ADR 0001](./adr/0001-the-app-serves-devtools-calls.md) says, but it is the
one that dials. Effect's `RpcServer` serves a socket only through a
`SocketServer`, which accepts sockets; there is no protocol for one socket
already open.

`answerAt(url, answers)`, in `actor-tab/effects/answer.ts`, is the one place
that works around it:

- It dials `url` with a WebSocket, and makes a `SocketServer` whose `run`
  hands that one socket to the server, then waits.
- When the socket ends, it ends, and says whether the socket ever opened:
  the Tab backs off when it did not, and dials again at once when it did.
- Before the server stops it closes the WebSocket itself, so DevTools sees
  the page leave at once rather than after two missed pings.
- The address the `SocketServer` gives is a loopback placeholder; nothing
  reads it.
