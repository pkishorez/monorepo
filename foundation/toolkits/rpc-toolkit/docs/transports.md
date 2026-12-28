# Why the transports work as they do

[The story](./story.md) says what each part is. This page keeps the reasons you
cannot see in the code, one part at a time. The websocket has long guides of
its own: [server](../src/rpc/transport/websocket/server/durable-object/README.md) and
[client](../src/rpc/transport/websocket/client/README.md).

## Each way on its own

### http

- The handlers and their services are built anew for each request. They live as
  long as the response does, streamed body included.
- The client sets `credentials` through Effect's `FetchHttpClient.RequestInit`.
  A client middleware that provides its own around `next` wins.
- Effect reads the global `fetch` once per process, so a test that replaces it
  has to do so before the first call.

### message-port

- A port could carry most values as they are. They are written as JSON would be
  anyway, so a `relay` can pass them on over another transport without reading
  them.
- A `PortFile` is the exception: the browser hands the file over without
  reading it into memory. Only a port can carry one, so a `relay` to a
  websocket cannot.
- A message that is not part of the protocol is dropped. The other side may be
  code the app did not write.

### in-process

- Values cross as they are, never written as text. Each side still checks their
  shape, so a wrong one fails just as it would over a wire.
- Headers and middleware work as they do over http. Effect's own
  `RpcTest.makeClient` takes the same path.

### on-exit

- Over a websocket, the other answers on that connection wait for the observer.
  Keep it short.

## The websocket client

- Effect takes the protocols once, but asks for the URL on every connect.
  Protocols given as an Effect are therefore read beside the URL, and kept for
  the socket opened right after it.
- Effect asks for the URL in a step that cannot be interrupted. The client makes
  its part interruptible, or closing would wait for a URL that may never come.
- A close with no code is told as 1006, the code a browser uses for a lost
  connection.
- A cookie goes with the request that opens a socket and never changes after. So a
  new sign-in needs a new socket, which is what `ReopenWhen` is for.
- `keepSubscribed` turns the end of a subscription into an error inside, and
  back again outside. Otherwise the stream would stay open, waiting for the next
  change of status.

## The websocket server in a program that keeps running

- One Effect server answers every socket. One per socket would wait forever when
  its socket closes before its last call ends.
- The route reads a socket at once after the upgrade. A message that comes
  before anyone reads is lost.
- A call carries its own headers only, never those of the upgrade, as on
  Cloudflare. A handler that needs those takes them from `connection`.

## The websocket server on Cloudflare

- The host may hand over a new wrapper around the same socket each time. So the
  wrappers are never compared, only the socket inside (`socket.ws`).
- Effect's server decodes a request in place. It gets a copy, so the one saved
  for a replay stays as it was sent.
- A connection's `initial` value is worked out before the upgrade, so a refusal
  is a real HTTP response. The record is written before the 101 goes out, so the
  first message always finds it.
- A close can go missing, such as during a deploy. On waking, the server compares
  what it saved with the sockets still open and forgets the rest.
- Clearing a checkpoint also says the stream should not be replayed.

### What the server saves

- A value sits in a box, so "nothing saved" and a saved `null` stay apart.
- The request's headers are kept, so a replay can check the sign-in again
  ([why](./adr/0004-replay-rechecks-authorization-without-readmission.md)).
- The table is marked `disposable`: losing its rows only means clients subscribe
  again.

### Names kept from before

`RpcConnection` and `StreamCheckpoint` still have ids that start with
`@pkishorez/effect-cloudflare/`, the package they came from. This is on purpose:
do not change them to match the new package.

## What an app ships

Each transport has its own door, so an app ships only the ones it uses
([why](./adr/0005-one-door-per-transport-named-exports.md)). A test bundles
small entries and looks for code that should not be there. The
`#__PURE__` marks in the code are what let a bundler drop the unused parts, so
they are not comments to clean up.
