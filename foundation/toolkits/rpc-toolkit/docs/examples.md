# The same Api, every way

One contract, one set of handlers and one program that calls them. Only the
`server` and the `client` change. A test runs the same code,
[examples.test.ts](../src/integration-tests/examples.test.ts).

Every `server` takes the group, then its handlers, then what that way needs.
Every `client` takes the group, then where the server is.

## What never changes

```ts
// contract.ts: both sides import it
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const Greetings = RpcGroup.make(
  Rpc.make('Hello', {
    payload: { name: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('Count', { success: Schema.Number, stream: true }),
);
```

```ts
// handlers.ts: the server's side
import { Effect, Stream } from 'effect';
import { Greetings } from './contract.ts';

export const Handlers = Greetings.toLayer({
  Hello: ({ name }) => Effect.succeed(`Hello, ${name}`),
  Count: () => Stream.make(1, 2, 3),
});
```

```ts
// program.ts: the app's side
import { Effect, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Greetings } from './contract.ts';

export const program = Effect.gen(function* () {
  const api = yield* RpcClient.make(Greetings);
  const hello = yield* api.Hello({ name: 'Ada' });
  const counted = yield* Stream.runCollect(api.Count());
  return { hello, counted };
}).pipe(Effect.scoped);
```

## HTTP

```ts
// worker.ts
import { server } from '@kestack/rpc-toolkit/rpc/http';

export default { fetch: server(Greetings, Handlers) };
```

```ts
// app.ts
import { client } from '@kestack/rpc-toolkit/rpc/http';

program.pipe(
  Effect.provide(client(Greetings, { url: 'https://api.example.com/rpc' })),
);
```

## A WebSocket to a program that keeps running

```ts
// main.ts, on Node
import { createServer } from 'node:http';
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node';
import { Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/long-running';

HttpRouter.serve(server(Greetings, Handlers, { path: '/live' })).pipe(
  Layer.provide(NodeHttpServer.layer(createServer, { port: 3000 })),
  Layer.launch,
  NodeRuntime.runMain,
);
```

```ts
// app.ts
import { client } from '@kestack/rpc-toolkit/rpc/websocket';

program.pipe(
  Effect.provide(client(Greetings, { url: 'ws://localhost:3000/live' })),
);
```

## A WebSocket to a Durable Object

```ts
// worker.ts
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/durable-object';

export class GreetingsObject extends Cloudflare.DurableObject<
  GreetingsObject,
  Cloudflare.DurableObjectShape
>()('GreetingsObject') {}

export default class GreetingsWorker extends Cloudflare.Worker<GreetingsWorker>()(
  'GreetingsWorker',
  { main: import.meta.filename },
  Effect.gen(function* () {
    const objects = yield* GreetingsObject;
    return {
      fetch: Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
        objects.getByName('everyone').fetch(request),
      ),
    };
  }).pipe(
    Effect.provide(
      GreetingsObject.make(Effect.succeed(server(Greetings, Handlers))),
    ),
  ),
) {}
```

The app's side is the `client` above: it cannot tell the two servers apart.

## A message port

```ts
// the page that answers
import { server } from '@kestack/rpc-toolkit/rpc/message-port';

const { port1, port2 } = new MessageChannel();
frame.contentWindow.postMessage('port', origin, [port2]);
Effect.runFork(Layer.launch(server(Greetings, Handlers, port1)));
```

```ts
// the page that asks, once it has its port
import { client } from '@kestack/rpc-toolkit/rpc/message-port';

program.pipe(Effect.provide(client(Greetings, port)));
```

## In the same process

There is no server to start, so the `client` takes the handlers itself.

```ts
import { client } from '@kestack/rpc-toolkit/rpc/in-process';

program.pipe(Effect.provide(client(Greetings, Handlers)));
```

## With sign-in

`@kestack/auth-toolkit` has a `serve` for HTTP and for each WebSocket. It takes
the Guard first, and the rest as here. See
[access.md](../../auth-toolkit/docs/access.md).
