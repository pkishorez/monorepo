# RPC Toolkit

Opinionated abstractions over Effect RPC and Effect HttpApi that capture the patterns already learned building real client–server integrations, so they are declared once instead of re-implemented per app.

## Language

**Middleware**:
A declaration on an endpoint or a group about how it may be called (sign-in, a capability, a rate limit), with a server half and an optional client half. A more specific endpoint's value replaces the group's; an endpoint without one inherits the group's; values are never merged. Built with `middleware` from the `rpc` door or the `http-api` door.
_Avoid_: Cannotation (the former name), annotation, requirement, policy (reserved for the auth-specific value a Middleware may carry)

**Declaration**:
The implementation-free part of a Middleware that lives in shared contract code: its identity, value type, what it provides, what it requires, and its error. Safe to import from both client and server bundles.
_Avoid_: definition, contract (reserved for the endpoint group itself)

**Server Implementation**:
The server-only half of a Middleware (`layer`): the per-request logic that receives the resolved value and produces what the Declaration promised to provide.
_Avoid_: handler, resolver (reserved for the consumer's own underlying service)

**Client Implementation**:
The client-only half of a Middleware (`client`), present only when its Declaration opts in: logic that rewrites an outgoing request before it is sent.
_Avoid_: client middleware, clientLayer (the former name)

**Exit Observer**:
What a Client Implementation attaches to a call it sends with `onExit`: run with that call's decoded Exit before the caller sees it, over every Transport. The way a Client Implementation reacts to an answer, since its `next` only sends.
_Avoid_: response hook, interceptor

**Nearest Wins**:
The one resolution rule for a Middleware's value: the declaration closest to the endpoint applies in full and shadows any group declaration.
_Avoid_: merge, combine, override chain

**Sibling**:
The two flavours of the toolkit, `Rpc` and `HttpApi`. Each is self-contained with the same Middleware shape; they share vocabulary, not a common core.
_Avoid_: adapter, transport layer

**Transport**:
How an Api is called and served: `http` (POST, NDJSON, batched), `websocket` (JSON, or binary when both ends say so, answered by a Long-Running Server or a Durable Object Server), `messagePort` (a `MessageChannel` port, JSON values by structured clone) or `inProcess` (no wire). Each is a client and server pair with the protocol fixed, so the two always agree.
_Avoid_: protocol (never chosen by a consumer), connection

**In-Process Transport**:
A Transport whose server is the group's handlers in the same process. Requests, headers, and middleware run as over a wire; nothing is sent or serialized.
_Avoid_: mock, local server, test client, In-Process Connection (the former name)

**Long-Running Server**:
The websocket server for a program that keeps running, such as a Node server. It holds its sockets in memory, so they end with the program.
_Avoid_: route (the former name), plain server, raw server

**Durable Object Server**:
The websocket server for a Cloudflare Durable Object, which sleeps while its sockets stay open. It saves what it must know in the object's Stream Store and restores it on waking.
_Avoid_: alchemy server, hibernating server

**Relay**:
Passing every call that arrives on a port to another Transport's client, and every answer back, without reading either, so the side in the middle needs no schema of the calls. Both ends must write values as JSON does: the message-port, websocket and http Transports do, the In-Process Transport does not.
_Avoid_: proxy, bridge, forwarder

**Hibernation Replay**:
Restarting an active streaming call after its server wakes, using the saved request and checkpoint while the client's connection remains open.
_Avoid_: reconnect, fiber resume

**Stream Store**:
Where the websocket server keeps what must survive hibernation: each socket's record (its client id and connection value) and each open stream's request and checkpoint. They are rows in the Durable Object's own SQLite, and the socket carries only its client id. A live socket whose record is missing is closed so the client resubscribes.
_Avoid_: attachment, session store, checkpoint store

**Subscription Restart**:
A fresh subscription initiated by the client after its connection is re-established. It is distinct from Hibernation Replay on an existing connection.
_Avoid_: hibernation replay

**Connection Identity**:
The identity established when a connection opens and retained for that connection. It does not by itself establish the caller's current authorization.
_Avoid_: current permissions

**Fresh Call**:
A new call received from a client, including a subscription started after reconnect. Restoration through Hibernation Replay is not a Fresh Call.

**Invocation Kind**:
The websocket server's distinction between a Fresh Call and Hibernation Replay. It describes why a call is executing, independently of the caller's identity or authorization.

**Admission Rate Limit**:
A limit on Fresh Calls accepted from a caller. Restoring an existing subscription through Hibernation Replay does not consume another admission by default.
