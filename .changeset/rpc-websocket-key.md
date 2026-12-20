---
'@kestack/rpc-toolkit': patch
---

The WebSocket transport serves RPC on a plain HTTP router with `route`, and a client can offer a key with `key`. The key travels as a subprotocol, because a browser can set no other header on a WebSocket, and the server refuses a socket without it before it opens.
