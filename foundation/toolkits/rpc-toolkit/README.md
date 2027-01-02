# @kestack/rpc-toolkit

Effect RPC and HttpApi with Middleware both sides agree on, four Transports with a fixed protocol, and a Durable Object server that survives sleep

## Big picture

Effect RPC and Effect HttpApi give you middleware, but every app re-invents the same layer on top: a declaration on an endpoint that says how it may be called, a server half that checks it, a client half that rewrites the outgoing request. rpc-toolkit ships that once as Middleware (`middleware` from the `rpc` door and from the `http-api` door). The declaration lives in shared contract code; the two halves stay on their own side of the wire. Who may call what is auth-toolkit's Guard, built on this Middleware; use [`@kestack/auth-toolkit`](../auth-toolkit/README.md) for sign-in and authorization.

The other thing every app re-invents is how a client reaches its server. Effect RPC gets four Transports, each its own door and each a client and server pair with the protocol fixed so the two always agree: `rpc/http` (POST, NDJSON, batched, on anything that speaks `Request` and `Response`), `rpc/websocket` (a client that restarts subscriptions after a reconnect, answered by a program that keeps running, or by a Cloudflare Durable Object that sleeps without breaking streams), `rpc/message-port` (over one end of a `MessageChannel`, such as a sandboxed iframe's, with a `relay` that passes its calls on to another Transport unread) and `rpc/in-process` (the handlers in the same process, no wire). Client code is `RpcClient.make(group)` on every Transport, so moving between them changes one layer.

A group is also a promise to every older client still running. The `snapshot` door captures what a group sends over the wire as plain data, and lists what changed between two captures: each change is `quiet` when an older client still works with the newer server, and `breaking` when it may not. It decides nothing else: where a capture is kept, and what a break leads to, is the app's choice.

A WebSocket has one client and two servers, chosen by where the server runs. `rpc/websocket/long-running` is for a program that keeps running, such as a Node server: its sockets live in memory. `rpc/websocket/durable-object` is for a Cloudflare Durable Object, which sleeps and forgets everything while its sockets stay open: it keeps who is connected and which streams are open in the object's own SQLite, and restores them when it wakes. It is made for Alchemy and [`@kestack/std-toolkit`](../std-toolkit/README.md), with nothing to configure ([ADR 0006](docs/adr/0006-the-durable-object-server-is-built-on-alchemy.md)). No other door imports Alchemy or Cloudflare.

Every way, from contract to client, is in [docs/examples.md](docs/examples.md), and a test runs them. How the code is split, and where a change goes, is in [docs/story.md](docs/story.md), and why each Transport works as it does in [docs/transports.md](docs/transports.md). Vocabulary is in [CONTEXT.md](CONTEXT.md) and the decisions behind the shape are in [docs/adr/](docs/adr/) and the repo's [ADR 0005](../../../docs/adr/0005-three-toolkits-three-doors.md). A full contract, server, worker and browser example is in [docs/websocket-example.md](docs/websocket-example.md). Long-form guides to the websocket Transport are its module READMEs: [server](src/rpc/transport/websocket/server/durable-object/README.md) and [client](src/rpc/transport/websocket/client/README.md).

## Install

```sh
pnpm add @kestack/rpc-toolkit @kestack/std-toolkit effect
```

- `effect` (peer, required): every door builds on `effect/rpc` or `effect/http-api`.
- `alchemy` and `@alchemy.run/cloudflare` (peers, optional): needed only by the `rpc/websocket/durable-object` door.
- `@kestack/kabuki` (peer, optional): needed only by the `rpc/fake` door, whose `net` is a Kabuki Fake.
- `@kestack/std-toolkit` (peer, required): the `rpc/websocket/durable-object` door's `server` keeps stream state in a StdTable on the Durable Object's SQLite, and the `snapshot` door describes shapes in its snapshot types.

## Exports

Each door exports plain names, so an app imports only what it uses and two doors' names meet only where the app renames one (`import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http'`). Why one door per Transport is [ADR 0005](docs/adr/0005-one-door-per-transport-named-exports.md).

### `@kestack/rpc-toolkit/rpc`

| Export       | What it does                                                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `middleware` | Declares a Middleware for `Rpc` and `RpcGroup` targets; the result carries `with`, `get`, `layer`, `client`, `middleware` and `value`.                          |
| `onExit`     | Runs an observer with the Exit of each call sent from within an effect, before the caller sees it, over every Transport.                                        |
| `ReopenWhen` | A Stream you provide: every websocket `client` opens a new socket each time it emits. auth-toolkit's `browser` provides it, so a new Account gets a new socket. |

### `@kestack/rpc-toolkit/rpc/http`

| Export   | What it does                                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `client` | Layer that provides an `RpcClient.Protocol` over HTTP POST and NDJSON with `fetch`, optionally with `credentials` and extra headers.         |
| `server` | Turns a group and its handlers into a `(request: Request) => Promise<Response>` that answers the http client, building handlers per request. |

### `@kestack/rpc-toolkit/rpc/websocket`

| Export           | What it does                                                                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client`         | Layer that provides an `RpcClient.Protocol` over a WebSocket speaking JSON, or binary with `binary`, plus the `RpcConnection` that tracks it; a `url` or `key` given as an Effect is run before every connect, and `dial` opens each socket in place of the global `WebSocket`. |
| `connection`     | The `RpcConnection` service: the connection's status, `keepSubscribed`, and the hooks the transport drives.                                                                                                                                                                     |
| `status`         | Stream of `connecting`, `connected` or `reconnecting`, deduplicated and primed with the current value.                                                                                                                                                                          |
| `keepSubscribed` | Re-runs a subscription stream after every reconnect until the consumer interrupts it.                                                                                                                                                                                           |
| `makeKey`        | Makes a new random key, for the long-running `server` and for the `key` its `client` offers.                                                                                                                                                                                    |
| `sameKey`        | Whether a key someone offers is the right one, without telling by its timing how much of it was.                                                                                                                                                                                |
| `checkpoint`     | Inside a streaming handler, gives `get`, `put` and `clear` for a small cursor that survives hibernation; on other Transports it remembers nothing.                                                                                                                              |
| `InvocationKind` | Context reference the server sets to `fresh` or `replay`; middleware reads it to skip admission on Hibernation Replay.                                                                                                                                                          |

### `@kestack/rpc-toolkit/rpc/websocket/long-running`

| Export   | What it does                                                                                                                                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server` | Serves a group over WebSockets at a `path` of an `HttpRouter`, in a program that keeps running, refusing any socket that does not offer the `key` given. `connection` gives handlers a value per socket and says when to close it, as on a Durable Object. With `binary` on both ends, calls carry bytes as they are. |

### `@kestack/rpc-toolkit/rpc/websocket/durable-object`

| Export        | What it does                                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server`      | Serves a group over the hibernating WebSockets of the Durable Object it runs in, returning the `fetch`, `webSocketMessage` and `webSocketClose` that object returns. |
| `RESUME_LOST` | Close code (4000) `server` sends a live socket whose record is missing, so the client reconnects and resubscribes.                                                   |

### `@kestack/rpc-toolkit/rpc/websocket/durable-object/fake`

| Export              | What it does                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fakeDurableObject` | A Durable Object for a test in Node: its state, SQLite and sockets. `sleep` gives it as it wakes, `rows` counts what a table holds. |
| `workerdGlobals`    | The globals a Durable Object has and Node does not, for a test to stub.                                                             |

### `@kestack/rpc-toolkit/rpc/in-process`

| Export   | What it does                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `client` | Layer that provides an `RpcClient.Protocol` answered by a group's handlers in the same process, with no transport and no serialization. |

### `@kestack/rpc-toolkit/rpc/message-port`

| Export     | What it does                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client`   | Layer that provides an `RpcClient.Protocol` over a port, each call one message, its values written as JSON writes them.                                                   |
| `server`   | Layer that serves a group's handlers over a port, `server(group, handlers, port)`, for the other end's `client`. `onUnknownCall` hears of a call the group does not have. |
| `relay`    | Passes every call arriving on a port to another `RpcClient.Protocol` that speaks JSON, such as a websocket client's, and every answer back, until its scope closes.       |
| `Port`     | The part of a `MessagePort` the Transport uses, so a browser's, a worker's or Node's fits.                                                                                |
| `PortFile` | A Schema for a `Blob` or `File` that crosses a port as itself, never as JSON. A `relay` cannot pass one on.                                                               |

### `@kestack/rpc-toolkit/rpc/fake`

| Export               | What it does                                                                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `net`                | A Fake network, for a FakeWorld: every `fetch` and WebSocket an http or websocket `client` opens reaches what is served on it, in the same page. `Cut`, `Restore`, `HoldAnswers` and `LetAnswersGo` change it, each for one host. |
| `netHttpServerLayer` | An `HttpServer` at an IP and a port (80 when not given) on the `net`, so a program serves there as it would on a computer.                                                                                                        |
| `Net`                | The `net`'s service: `serve` puts an app at a host until its Scope closes.                                                                                                                                                        |

### `@kestack/rpc-toolkit/snapshot`

| Export             | What it does                                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `captureContract`  | Captures every call of a group as it is on the wire: unary or stream, and its payload, success and error, `null` where none. |
| `diffContract`     | Lists every change between two snapshots, each `quiet` or `breaking` with a plain reason.                                    |
| `ContractSnapshot` | Effect Schema of a snapshot: each call's shape by the call's name.                                                           |

### `@kestack/rpc-toolkit/http-api`

| Export       | What it does                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `middleware` | Same shape as the `rpc` door's `middleware` over `HttpApiEndpoint` and `HttpApiGroup`, plus a `security` option that feeds OpenAPI and hands the credential to the server half. |

## Usage

### Limit how often an endpoint may be called

The contract declares a `RateLimit` Middleware with a value: the group allows 100 calls, `Search` only 2. The server half counts Fresh Calls per endpoint and fails past the nearest limit. The `rpc/in-process` client serves it in the same process. Lifted from `src/integration-tests/rate-limit.test.ts`.

```ts
import { Effect, Layer, Option, Schema } from 'effect';
import { Rpc as EffectRpc, RpcClient, RpcGroup } from 'effect/rpc';
import { middleware } from '@kestack/rpc-toolkit/rpc';
import { client as inProcessClient } from '@kestack/rpc-toolkit/rpc/in-process';
import { InvocationKind } from '@kestack/rpc-toolkit/rpc/websocket';

// contract.ts: imported by client and server
class TooManyCalls extends Schema.Error<TooManyCalls>('app/TooManyCalls')({
  _tag: Schema.tag('TooManyCalls'),
}) {}
const RateLimit = middleware<number>()('app/RateLimit', {
  error: TooManyCalls,
});
const Search = EffectRpc.make('Search', { success: Schema.String }).pipe(
  RateLimit.with(2),
);
const List = EffectRpc.make('List', { success: Schema.String });
const Api = RateLimit.with(100)(RpcGroup.make(Search, List));

// server.ts
const RateLimitLive = RateLimit.layer(
  Effect.sync(() => {
    const calls = new Map<string, number>();
    return ({ rpc, value }) =>
      Effect.gen(function* () {
        if ((yield* InvocationKind) === 'replay') return;
        const count = (calls.get(rpc._tag) ?? 0) + 1;
        calls.set(rpc._tag, count);
        if (count > Option.getOrElse(value, () => Infinity)) {
          return yield* new TooManyCalls();
        }
      });
  }),
);

const Handlers = Api.toLayer({
  Search: () => Effect.succeed('found'),
  List: () => Effect.succeed('listed'),
});

// a client of the same process
const program = Effect.gen(function* () {
  const api = yield* RpcClient.make(Api);
  return yield* api.Search();
}).pipe(
  Effect.scoped,
  Effect.provide(inProcessClient(Api, Layer.merge(Handlers, RateLimitLive))),
);
```

- `middleware<V>()` is curried so the value type is given while the rest (`provides`, `requires`, `error`, `client`) is inferred.
- Nearest Wins: `RateLimit.get(Api.requests.get('Search'))` is `2`, `List` inherits `100`; values are never merged.
- `layer` receives the resolved value and the native middleware options; what it returns is provided as `provides` to handlers. A Middleware that `requires` a service must be attached before the one that `provides` it.
- `client: true` in the options makes the client half (`RateLimit.client(...)`) mandatory when building an `RpcClient`.
- A call restored by Hibernation Replay has `InvocationKind` `replay` and is not counted again.

### Serve an Api over HTTP and call it

The `rpc/http` door's `server` answers one `Request` with a `Response`, so it runs on a Worker, Bun, Node or a test. Its `client` calls it. Lifted from `src/rpc/transport/http/http.test.ts`.

```ts
import { Context, Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  client as httpClient,
  server as httpServer,
} from '@kestack/rpc-toolkit/rpc/http';

class Greeting extends Context.Service<Greeting, string>()('app/Greeting') {}

// server: (request: Request) => Promise<Response>
export const answer = httpServer(Api, Handlers, {
  services: (request) =>
    Layer.succeed(Greeting, request.headers.get('x-greeting')!),
});

// client
const program = Effect.gen(function* () {
  const api = yield* RpcClient.make(Api);
  const hello = yield* api.Hello({ name: 'Ada' });
  const counted = yield* Stream.runCollect(api.Count({ to: 3 }));
  return { hello, counted };
}).pipe(
  Effect.scoped,
  Effect.provide(
    httpClient(Api, {
      url: 'https://api.example.com/rpc',
      credentials: 'omit',
      headers: { 'x-greeting': 'Hi' },
    }),
  ),
);
```

- Only a POST is answered; anything else is a 405 with `Allow: POST`.
- `handlers` and `services(request)` are built fresh for each request and live as long as its response, which a streamed body outlives.
- `wrap: (app) => app` wraps how every request is answered, such as setting a header on every response; rpc-toolkit itself knows nothing of sign-in.
- The client gives the `RpcClient.Protocol` only; `RpcClient.make(group)` on top is the same on every Transport.

### Keep a stream alive across hibernation and reconnects

The server checkpoints its cursor so a replay after waking continues where it was; the client restarts the subscription after a dropped socket. One Worker passes every request to one Durable Object, which runs the server. Trimmed from [docs/websocket-example.md](docs/websocket-example.md).

```ts
// counter-worker.ts
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect, Option, Schema, Stream } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/durable-object';
import {
  checkpoint,
  client as websocketClient,
  keepSubscribed,
} from '@kestack/rpc-toolkit/rpc/websocket';

const Handlers = Counter.toLayer({
  watch: () =>
    Stream.unwrap(
      Effect.gen(function* () {
        const progress = yield* checkpoint(Schema.Number);
        let cursor = Option.getOrElse(
          yield* progress.get().pipe(Effect.orDie),
          () => 0,
        );
        return Stream.repeatEffect(
          Effect.gen(function* () {
            yield* Effect.sleep('1 second');
            yield* progress.put(++cursor).pipe(Effect.orDie);
            return cursor;
          }),
        );
      }),
    ),
});

export class CounterObject extends Cloudflare.DurableObject<
  CounterObject,
  Cloudflare.DurableObjectShape
>()('CounterObject') {}

export default class CounterWorker extends Cloudflare.Worker<CounterWorker>()(
  'CounterWorker',
  { main: import.meta.filename, workersDev: true },
  Effect.gen(function* () {
    const objects = yield* CounterObject;
    return {
      fetch: Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        objects.getByName('everyone').fetch(request),
      ),
    };
  }).pipe(
    Effect.provide(
      CounterObject.make(Effect.succeed(server(Counter, Handlers))),
    ),
  ),
) {}

// client.ts
const watch = Effect.gen(function* () {
  const client = yield* RpcClient.make(Counter);
  yield* keepSubscribed(() => client.watch()).pipe(
    Stream.runForEach((value) => Effect.sync(() => render(value))),
  );
}).pipe(
  Effect.provide(websocketClient(Counter, { url: workerUrl })),
  Effect.scoped,
);
```

- Streaming handlers are re-run on wake, not resumed. Read the checkpoint first and keep the pre-stream section idempotent.
- What must survive a sleep is kept in the Durable Object's own SQLite, in a table `server` makes itself, `rpc_stream_store`.
- An object that also answers other routes calls `server` itself: `const live = yield* server(Counter, Handlers)`, then returns `{ ...live, fetch }` with a `fetch` that runs `live.fetch` for the socket's path.
- Hibernation Replay happens on the existing connection and is invisible to the client; only a dropped socket triggers `keepSubscribed`, which is a Fresh Call and runs client middleware again.
- `server`'s `connection` works out one value per socket at the upgrade. With `keep`, it is asked again before a stream sends anything and after each call: an answer such as `{ code: 4001, reason: 'signed out' }` closes the socket, with no timer keeping the object awake.
- Use `Layer.provideMerge` when your own code also needs the websocket `connection`; plain `Layer.provide` hides it.

### Find what a change to a contract breaks

Keep a capture of the contract that is live, and compare the one in the code with it. Lifted from `src/snapshot/tests/diff.test.ts`.

```ts
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract, diffContract } from '@kestack/rpc-toolkit/snapshot';

const Ready = Schema.TaggedStruct('Ready', {});
const Paused = Schema.TaggedStruct('Paused', {});

const live = captureContract(
  RpcGroup.make(Rpc.make('Status', { success: Ready })),
);
const now = captureContract(
  RpcGroup.make(Rpc.make('Status', { success: Schema.Union([Ready, Paused]) })),
);

diffContract(live, now);
// [{ rpc: 'Status', impact: 'breaking', path: ['success', 'Paused'], reason: 'a new choice' }]
```

- A new call and a new optional field are quiet. A call or field removed or renamed, a new required field, a changed type or check, and unary to stream are breaking.
- A choice is a member of a union, a literal, or an error. Adding one to a success or an error is breaking, as an older client cannot read it, and removing one is quiet. In a payload it is the other way round, as the server reads it.
- An ESchema is captured as its latest version with `_v`, so a new version is a breaking change: older clients cannot read it.
- The order of calls, fields and choices is not a change.
