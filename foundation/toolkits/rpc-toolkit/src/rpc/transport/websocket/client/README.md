# rpc/websocket client

```ts
import {
  client,
  connection,
  keepSubscribed,
  status,
} from '@kestack/rpc-toolkit/rpc/websocket';

client; // the Transport's client half
connection; // the RpcConnection service
status; // connecting, connected or reconnecting
keepSubscribed; // re-run a subscription after every reconnect
```

The browser half of the websocket Transport. Two jobs:

1. **Wire the Transport** — an `RpcClient` protocol over a WebSocket speaking JSON (as
   the server does), with the `ws://` URL derived from `location` and reconnection
   turned on.
2. **Track the connection** — expose whether you are connected, and re-run your
   subscriptions after every reconnect.

Job 2 is what pairs with the websocket [`server`](../server/README.md). The server
keeps stream state alive across hibernation; this keeps the client re-attached to it.

---

## The problem

`RpcClient.layerProtocolSocket({ retryTransientErrors: true })` reconnects a dropped
socket for you. It does **not** restart what was running on it.

A request in flight fails and you retry it — fine. But a _stream_ subscription is not a
request you can retry; it is a long-lived attachment. When the socket dies, the server
stops pushing and the client stream just sits there. The transport is healthy again, and
your UI has silently stopped updating. Nothing errors. Nothing logs.

`keepSubscribed` closes that gap: it tears down and re-runs your subscription every time
a new connection is established.

---

## Quick start

```ts
import * as Layer from 'effect/Layer';
import * as ManagedRuntime from 'effect/ManagedRuntime';
import { RpcClient } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';

const protocol = client(ChatRpcs, { url: '/rpc/chat' });

export const runtime = ManagedRuntime.make(
  Layer.effect(ChatApi, RpcClient.make(ChatRpcs)).pipe(
    Layer.provideMerge(protocol),
  ),
);
```

Then, anywhere in that runtime:

```ts
yield *
  Stream.runForEach(
    keepSubscribed(() => api.subscribeMessages({ '>': cursor })),
    applyBatch,
  );
```

### `Layer.provideMerge`, not `Layer.provide`

`client` outputs three services: `RpcClient.Protocol`,
`RpcConnection`, and `RpcClient.ConnectionHooks`. Plain `Layer.provide` would satisfy the
client and then **hide** `RpcConnection` from your own code, so `keepSubscribed` would
not typecheck. Use `provideMerge`.

---

## The URL

One field, relative or absolute:

| You pass                   | With `location`           | You get                      |
| -------------------------- | ------------------------- | ---------------------------- |
| `'/rpc/chat'`              | `https://example.com/app` | `wss://example.com/rpc/chat` |
| `'/rpc'`                   | `http://localhost:5173/`  | `ws://localhost:5173/rpc`    |
| `'wss://other.test/rpc'`   | anything                  | `wss://other.test/rpc`       |
| `'https://other.test/rpc'` | anything                  | `wss://other.test/rpc`       |

The query is kept (handy for connection tokens) and the hash dropped. Resolution happens **lazily at layer build time**, so a
module-level `ManagedRuntime` is safe to construct during SSR — nothing touches
`location` until the runtime is first used in a browser.

A relative URL with no `globalThis.location` (SSR, a Worker) throws a descriptive error
rather than producing a broken URL. Pass an absolute URL there.

### A URL that changes between connects

Pass an Effect instead of a string and it runs again before every connect,
so a reconnect carries what changed since, such as a fresh token (a browser
cannot set headers on a WebSocket):

```ts
client(ChatRpcs, {
  url: Effect.map(currentToken, (token) => `/rpc/chat?access_token=${token}`),
});
```

### Protocols, the one header a browser can set

A browser cannot set headers on a WebSocket, except `Sec-WebSocket-Protocol`.
`protocols` offers subprotocols there, which is how a client can hand over a
secret without putting it in the URL. Like `url`, it may be an Effect, run
before every connect:

```ts
client(ChatRpcs, {
  url: 'wss://example.com/rpc',
  protocols: ['chat', `key.${key}`],
});
```

The server must select one of them, or the browser drops the connection.

### Watch, how each socket ends

A browser cannot read why a server refused a WebSocket, only how it closed.
A server that refuses one for its own reasons accepts it and closes it at
once, with a code of its own. `watch` is told each socket's first frame in,
`answered`, and how it closed, `closed`, with its code and reason:

```ts
client(ChatRpcs, {
  url: 'wss://example.com/rpc',
  watch: {
    answered: () => setRefused(null),
    closed: ({ code, reason }) => code === 4409 && setRefused(reason),
  },
});
```

### Dial, what opens each socket

Each socket is the global `WebSocket` unless `dial` opens another: anything
shaped like one (`Socket.WebSocketLike`), such as an in-memory socket whose
other end is a server in the same page. Everything above runs as it would
over the network: the URL and protocols on each connect, `watch`, the
reconnects.

```ts
client(ChatRpcs, {
  url: 'wss://chat.example/rpc',
  dial: (url, protocols) => inPage.open(url, protocols),
});
```

---

## Connection status

```ts
type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';
```

- `connecting` — never reached the server yet.
- `connected` — live.
- `reconnecting` — was connected at least once, currently is not.

There is **no terminal state**. `RpcClient.ConnectionHooks` only reports connect and
disconnect; it has no "gave up" signal, so neither does this.

```ts
yield * Stream.runForEach(status, (now) => Effect.sync(() => setStatus(now)));
```

The stream is deduplicated (`Stream.changes`) and emits the current value immediately on
subscribe, so there is nothing to prime.

---

## `keepSubscribed`: free function or service method?

Both exist and behave identically. They differ only in where the `RpcConnection`
requirement lands.

**Free function** — leaves `RpcConnection` in the stream's `R`. Use it when the stream is
consumed inside the runtime that provides it:

```ts
yield *
  Stream.runForEach(
    keepSubscribed(() => api.streamHello()),
    handle,
  );
```

**Service method** — returns `Stream<A, E, R>` with no `RpcConnection` in `R` at all. Use
it when the stream **escapes** the runtime, which is otherwise the one case where you end
up re-providing the service by hand:

```ts
const rpc = yield * connection;
return rpc
  .keepSubscribed(() => api.subscribeMessages({ '>': cursor }))
  .pipe(Stream.orDie); // hands a fully-provided stream to the caller
```

### Semantics

- Restarts **once** per reconnect, not once per hook fire — an internal generation
  counter distinguishes a genuine new connection from a repeat signal.
- A subscription that **completes on its own** is done. It is not resumed on the next
  reconnect.
- Errors **propagate**. `keepSubscribed` does not swallow a failing subscription.
- Interrupting the consumer stops it for good — no restart after cancellation.
- Separate invocations are independent; each tracks its own subscription.

---

## API

```ts
client(group, options: {
  url: string | Effect<string>   // relative or absolute
  protocols?: ReadonlyArray<string> | Effect<ReadonlyArray<string>>
  retryTransientErrors?: boolean // default true
  watch?: SocketWatch            // each socket's first frame in, and its close
  binary?: boolean               // SchemaBinary instead of JSON, false by default
}): Layer.Layer<RpcClient.Protocol | RpcConnection | RpcClient.ConnectionHooks>

connection         // the RpcConnection service:
                                 //   connectionStatus, keepSubscribed, hooks

status: Stream<ConnectionStatus, never, RpcConnection>
keepSubscribed: <A, E, R>(
  subscribe: () => Stream<A, E, R>,
) => Stream<A, E, R | RpcConnection>

type ConnectionStatus
type SocketClose                 // { code, reason }
type SocketWatch                 // { answered?, closed? }
```

The connection layer and its constructor are deliberately **not** exported —
`client` is the only supported way to get an `RpcConnection`, so there is
no way to end up with a tracker the transport is not driving. The client speaks JSON, as
both servers do. `binary: true` changes that, for calls that carry bytes, and only
the long-running server speaks it: give it `binary: true` too.

---

## Limitations

**Not Cloudflare-specific.** Nothing here knows about Durable Objects; it works against
any Effect RPC server over a socket. It ships in this package because it is the client
you want when the server is the websocket `server`.

**Browser-oriented.** `client` uses the global `WebSocket` constructor and
resolves relative URLs against `location`. Elsewhere, pass an absolute URL.

**Each app still declares its own tagged client service.** The `Context.Service` wrapper
around `RpcClient.make(Group)` is a few lines of boilerplate per app. Absorbing it would
mean threading `RpcGroup` generics through a factory, which was judged not worth it.
