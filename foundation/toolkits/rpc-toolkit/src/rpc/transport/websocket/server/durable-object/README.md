# The Durable Object server

```ts
import {
  RESUME_LOST,
  server,
} from '@kestack/rpc-toolkit/rpc/websocket/durable-object';
import { checkpoint, InvocationKind } from '@kestack/rpc-toolkit/rpc/websocket';

server; // serve an Api over hibernating sockets
RESUME_LOST; // close code 4000: "resubscribe, nothing was kept"
checkpoint; // "where was I?" inside a streaming handler
InvocationKind; // fresh or replay
```

An Effect `RpcServer` that runs over **hibernatable** Durable Object WebSockets, so your
streams survive the Durable Object being evicted from memory.

The browser half of this lives in
the websocket [`client`](../../client/README.md) — it re-subscribes your
streams when the socket reconnects.

---

## The problem

A Durable Object holding a WebSocket the normal way is **pinned in memory**:

```ts
ws.accept(); // I own this socket, so I can never be evicted
```

You are billed for wall-clock duration for as long as any tab is open. One idle user
overnight bills you for the whole night.

Cloudflare's fix is hibernation — hand the socket to the runtime instead:

```ts
state.acceptWebSocket(ws); // runtime owns it, evict me freely
```

Now Cloudflare destroys your object while idle — every closure, every `Map`, every running
fiber — while **keeping the TCP connection alive at the edge**. You stop being billed. The
client notices nothing.

And that last part is the catch. In the non-hibernating world, a dying object closed its
sockets, the client reconnected, and your streams were quietly repaired by that reconnect.
**Hibernation removes the disconnect, so it removes the recovery.** A client subscribed to a
stream sits on a healthy-looking socket behind a fiber that no longer exists, forever.

This package gives that recovery back, on the server, invisibly.

---

## The mental model

Your object keeps dying and waking up. On wake it has an open socket and knows nothing.
Two kinds of sticky notes can survive on each socket:

|                | question it answers | written by                       | changes?   |
| -------------- | ------------------- | -------------------------------- | ---------- |
| **connection** | _who is this?_      | the package, once, at connect    | no         |
| **checkpoint** | _where was I?_      | your stream handler, as it works | constantly |

That's the whole package. Everything else — eviction, replay, ping/pong, rebuilding the
socket map — is internal and never surfaces.

**Three rules:**

1. Every streaming handler is **re-run from the top** when the object wakes. If it has
   resumable progress, read its checkpoint first and continue from it.
2. Sticky notes are rows in the object's own SQLite. Store a cursor, not a payload: a row is
   written each time.
3. `checkpoint` only remembers inside a WebSocket-server stream. Anywhere else
   (in-process, http, a non-streaming handler) it simply remembers nothing: `get` finds
   `None` and `put`/`clear` do nothing, so the same handler runs on every Transport.

---

## Install

See the [package README](../../../../../../README.md#install). It is built on `alchemy`,
`@alchemy.run/cloudflare` and `@kestack/std-toolkit`, and runs in an Alchemy Durable Object only.

---

## Quick start

Your RPC contract does not change. Nothing about it is Cloudflare-specific:

```ts
import { Rpc, RpcGroup } from 'effect/rpc';
import * as Schema from 'effect/Schema';

export class CounterUpdate extends Schema.Class<CounterUpdate>('CounterUpdate')(
  {
    count: Schema.Number,
  },
) {}

export class CounterRpcs extends RpcGroup.make(
  Rpc.make('increment'),
  Rpc.make('watch', { success: CounterUpdate, stream: true }),
) {}
```

Wire the Durable Object:

```ts
import * as Cloudflare from '@alchemy.run/cloudflare';
import * as Effect from 'effect/Effect';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/durable-object';

const CounterObject = Cloudflare.DurableObject(
  'CounterObject',
  Effect.succeed(server(CounterRpcs, makeCounterHandlers())),
);
```

An object that answers more than the socket spreads it, and sends the socket's path to it:

```ts
Effect.gen(function* () {
  const live = yield* server(CounterRpcs, makeCounterHandlers());
  return {
    ...live,
    fetch: Effect.gen(function* () {
      const { url } = yield* HttpServerRequest.HttpServerRequest;
      return yield* url.startsWith('/live') ? live.fetch : everythingElse;
    }),
  };
});
```

Note the shape: `server` gives **three** entry points, not one `fetch`. You no longer own a
connection for its lifetime — you own callbacks that get handed sockets you don't remember.
The server speaks JSON, as the websocket `client` does; there is nothing to configure.

A Worker in front passes each request to the object:
[a full example](../../../../../../docs/websocket-example.md).

---

## `checkpoint` — "where was I?"

### Before and after

A stream that keeps its position in a closure works fine in dev and rewinds in production
the first time the object is evicted:

```ts
// ❌ broken under hibernation
watch: () =>
  Stream.unwrap(
    Effect.gen(function* () {
      let cursor = 0; // gone the moment the object is evicted
      return changes.pipe(Stream.mapEffect(() => readSince(cursor)));
    }),
  ),
```

The fix is a read-resume-write sandwich around code that otherwise doesn't change:

```ts
// ✅ survives hibernation
import { checkpoint } from '@kestack/rpc-toolkit/rpc/websocket';

const Cursor = Schema.Struct({ cursor: Schema.Number });

watch: () =>
  Stream.unwrap(
    Effect.gen(function* () {
      const progress = yield* checkpoint(Cursor);

      // 1. have I been here before?
      const saved = yield* progress.get().pipe(Effect.orDie);
      let cursor = Option.match(saved, {
        onNone: () => 0,
        onSome: ({ cursor }) => cursor,
      });

      return changes.pipe(
        Stream.mapEffect(() =>
          readSince(cursor).pipe(
            Effect.tap((batch) => {
              // 2. note where I am, every time I advance
              cursor = batch.at(-1)?.id ?? cursor;
              return progress.put({ cursor }).pipe(Effect.orDie);
            }),
          ),
        ),
      );
    }),
  ),
```

### Honouring a client-supplied starting point

The saved checkpoint wins over what the client asked for — otherwise every wake replays
from the client's original request:

```ts
subscribe: ({ since }) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const progress = yield* checkpoint(Cursor);
      const saved = yield* progress.get().pipe(Effect.orDie);
      const cursor = Option.match(saved, {
        onNone: () => since, // first subscribe — trust the client
        onSome: ({ cursor }) => cursor, // resumed — trust ourselves
      });
      // ...
    }),
  ),
```

### Opaque checkpoint data

Pass `Schema.Unknown` when structured-cloneable values should round-trip as-is:

```ts
Effect.gen(function* () {
  const progress = yield* checkpoint(Schema.Unknown);
  yield* progress.put({ page: 3 });
  const saved = yield* progress.get(); // Option<unknown>
});
```

Prefer a specific schema when the value's shape may change between deploys — see _Limitations_.

### Explicitly finishing

Completed streams are cleaned up automatically when the handler exits. Call `clear` only
when the stream stays open but has nothing more to resume from; a cleared stream is not
replayed on the next wake:

```ts
Effect.gen(function* () {
  const progress = yield* checkpoint(Cursor);
  yield* progress.clear;
});
```

---

## The connection slot — "who is this?"

Everything about _what a connection is_ belongs to you. The package only stores the value
and hands it back after every wake.

```ts
// app/connection.ts
import * as Context from 'effect/Context';
import * as Schema from 'effect/Schema';

export const IdentitySchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('anon') }),
  Schema.Struct({
    kind: Schema.Literal('user'),
    userId: Schema.String,
    email: Schema.String,
  }),
]);

export const Identity = Context.Reference<typeof IdentitySchema.Type>(
  'my-app/Identity',
  { defaultValue: () => ({ kind: 'anon' }) },
);
```

### Resolving it from the upgrade request

`initial` runs **once**, before the WebSocket upgrade:

```ts
Effect.gen(function* () {
  const auth = yield* AuthService;

  const rpc = yield* server(ChatRpcs, handlers, {
    connection: {
      tag: Identity,
      schema: IdentitySchema,
      initial: (request) =>
        auth.verify(request.headers.cookie).pipe(
          Effect.map((session) => ({
            kind: 'user' as const,
            userId: session.user.id,
            email: session.user.email,
          })),
          Effect.orElseSucceed(() => ({ kind: 'anon' as const })),
        ),
    },
  });
});
```

### Reading it in any handler

Streaming or not — it's a plain value from your own tag:

```ts
sendMessage: (payload) =>
  Effect.gen(function* () {
    const who = yield* Identity;
    if (who.kind === 'anon') return yield* Effect.fail(new NotLoggedIn());
    return yield* send({ ...payload, userId: who.userId });
  }),
```

### Rejecting the connection outright

`initial` runs before the upgrade, so failing it returns a real HTTP response instead of a
101 — better than a bare WebSocket close code the client can't interpret:

```ts
initial: (request) =>
  auth.verify(request.headers.cookie).pipe(
    Effect.map((session) => ({ kind: 'user' as const, userId: session.user.id })),
    Effect.orElseFail(() =>
      HttpServerResponse.text('Unauthorized', { status: 401 }),
    ),
  ),
```

### Without a schema

Plain structured-cloneable data needs no schema:

```ts
connection: {
  tag: Tenant,
  initial: (request) =>
    Effect.succeed({ tenantId: request.headers['x-tenant-id'] ?? 'public' }),
},
```

### Omitting it entirely

Connections that carry no state just leave `connection` out:

```ts
Effect.gen(function* () {
  const rpc = yield* server(group, handlers);
});
```

If no value was stored — never set, or it failed to decode after a shape change — the
package **does not provide the tag at all**, so your `Context.Reference`'s own
`defaultValue` applies. That's why the tag carries the fallback and the API has no
`default` option.

---

## Where stream state lives

The sticky notes live in a **Stream Store**: rows in the Durable Object's own SQLite, through
`@kestack/std-toolkit`. The socket's attachment carries only its client id.

- It creates its table, `rpc_stream_store`, beside the tables of your own. It is a disposable
  table: a schema change its rows cannot take wipes them, which only drops pending resumes. No
  migration step.
- Each socket's record and each open stream (request with headers, plus checkpoint) is a row,
  partitioned by client id. Checkpoints must be JSON values.
- Rows are hard-deleted, never soft-deleted: a stream's row when it ends (exit, interrupt, or
  `clear`), a socket's rows when it closes, and on every boot the rows of any socket that is
  no longer live (a close that never arrived, e.g. during a deploy). No timers.

A live socket without a record is **closed** with `RESUME_LOST` (4000, `resume lost`). Its
streams are not replayed; the client reconnects and resubscribes from its own cursor. The
record is written in `fetch`, before the 101 goes back, so a new socket always has one.

---

## What happens behind the scenes

| moment                       | what the package does                                                                                                                                                      |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch`                      | runs `initial`, then `Cloudflare.upgrade()` (which calls `state.acceptWebSocket`), assigns a client id, writes the socket's record to the Stream Store                     |
| every boot                   | `state.getWebSockets()`, loads each socket's record, closes those without one, and has the store forget sockets that are gone — same code on a cold start and after a wake |
| a stream request arrives     | persists the request message in the Stream Store and provides the checkpoint scoped to it                                                                                  |
| a non-stream request arrives | nothing persisted — it completes within one wake                                                                                                                           |
| wake-up                      | replays every persisted request, with `InvocationKind` set to `replay`, before processing the message that woke it                                                         |
| stream completes             | drops the persisted request; nothing left to replay                                                                                                                        |
| socket closes                | the Stream Store forgets the socket and every stream on it                                                                                                                 |
| idle                         | ping/pong is registered as a Cloudflare **auto-response**, answered at the edge without waking the object                                                                  |

---

## Limitations

**Streaming handlers must be replay-safe.** They are re-run, not resumed. A handler with
side effects at the top (writing a row, sending an email, incrementing something) will
repeat them on every wake. Keep the pre-stream section idempotent.

**Connection state is write-once.** The value never changes while the socket is open. When it
can stop being true, such as a sign-in, give `connection` a `keep`: it is asked before a stream
sends anything and after each call, and says how to close the socket.

**Connection values outlive deploys.** A socket hibernating right now carries a value written by
your _previous_ build. Change the shape and it wakes up mismatched. A `schema` turns that
into a clean decode miss that falls back to the tag's default; without one you get whatever
the old build wrote. Version deliberately, or expect one degraded generation of sockets
after a shape change.

**No RPC-level acknowledgement.** The protocol reports `supportsAck: false`, so there is no
backpressure — a fast producer can outrun a slow client.

**In-flight non-streaming requests are not persisted.** They're assumed to complete within a
single wake. If the object dies mid-request the client's promise never settles.

**`webSocketError` is not handled.** Only `fetch`, `webSocketMessage`, and `webSocketClose`
are wired.

**Beta surface.** Built on `effect/rpc`. The peer range will need bumping as the
beta moves.

---

## API

```ts
server<Rpcs, E, R, A>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>, E, never>,
  options?: {
    connection?: {
      tag: Context.Reference<A>
      initial: (request: HttpServerRequest) => Effect<A, HttpServerResponse>
      schema?: Schema.Codec<A, unknown>
      keep?: (value: A) => Effect<{ code: number; reason: string } | null>
    }
  },
): Effect<{
  fetch: Effect<HttpServerResponse>
  webSocketMessage: (socket: Cloudflare.WebSocket, data: string | ArrayBuffer) => Effect<void>
  webSocketClose: (socket: Cloudflare.WebSocket, code: number, reason: string) => Effect<void>
}, never, Cloudflare.DurableObjectState | RuntimeContext>

checkpoint<S extends Schema.Top>(schema: S): Effect<{
  get: () => Effect<Option<S['Type']>, SchemaError, S['DecodingServices']>
  put: (value: S['Type']) => Effect<void, SchemaError, S['EncodingServices']>
  clear: Effect<void>
}>

InvocationKind: Context.Reference<'fresh' | 'replay'>

RESUME_LOST: 4000
```
