# Middleware over the websocket Transport

Keep the contract, server implementation, and browser implementation in separate
files. The application supplies its token verifier; this example does not treat
client-supplied identity or roles as trusted authorization.

```ts
// contract.ts — imported by the server and browser
import { Schema } from 'effect';
import { Rpc as EffectRpc, RpcGroup } from 'effect/rpc';
import { middleware } from '@kestack/rpc-toolkit/rpc';

export class Forbidden extends Schema.Error<Forbidden>('example/Forbidden')({
  _tag: Schema.tag('Forbidden'),
}) {}

export const Access = middleware<boolean>()('example/Access', {
  error: Forbidden,
  client: true,
});

export const Counter = Access.with(true)(
  RpcGroup.make(
    EffectRpc.make('watch', { success: Schema.Number, stream: true }),
  ),
);
```

```ts
// server.ts — server only
import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { checkpoint, InvocationKind } from '@kestack/rpc-toolkit/rpc/websocket';
import { Access, Counter, Forbidden } from './contract.js';

export const makeHandlers = (options: {
  authorize: (token: string | undefined) => Effect.Effect<void, Forbidden>;
  checkRateLimit: (token: string | undefined) => Effect.Effect<void, Forbidden>;
}) =>
  Layer.merge(
    Access.layer(({ headers }) =>
      Effect.gen(function* () {
        // Revalidate on both fresh calls and replay. Do not cache permissions here.
        yield* options.authorize(headers.authorization);
        if ((yield* InvocationKind) === 'fresh') {
          yield* options.checkRateLimit(headers.authorization);
        }
      }),
    ),
    Counter.toLayer({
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
    }),
  );
```

With Alchemy, declare the Durable Object that serves the group and the Worker in
front of it. Here, `authorization.ts` is your server-only implementation of the
`authorize` and `checkRateLimit` callbacks accepted by `makeHandlers` above.

```ts
// counter-worker.ts — default export required by Alchemy
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/durable-object';
import { Counter } from './contract.js';
import { makeHandlers } from './server.js';
import { authorization } from './authorization.js';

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
      CounterObject.make(
        Effect.succeed(server(Counter, makeHandlers(authorization))),
      ),
    ),
  ),
) {}
```

The Worker passes every request to one object, and `server` returns the callbacks
that object needs. The server and client both speak JSON, so there is no
serialization to match. If your authorization reads Effect `Config`, read it in
the Effect given to `CounterObject.make`, which also runs while Alchemy plans a
deploy, so the settings are found and bound. The
[Todos sample](../../../../devtools/samples/todos/server/todos-object.ts) does so.

```ts
// alchemy.run.ts — infrastructure entry point
import { Stack } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import CounterWorker from './counter-worker.js';

export default Stack(
  'CounterExample',
  {
    providers: Cloudflare.providers(),
    state: Cloudflare.state(),
  },
  Effect.map(CounterWorker, (worker) => ({ url: worker.url })),
);
```

Install the toolkit's declared `alchemy` and `@alchemy.run/cloudflare` peer
versions and configure your Alchemy Cloudflare credentials. Run
`pnpm exec alchemy dev` locally, or `pnpm exec alchemy deploy` to provision the
stack. Pass the stack's `url` output to `watchCounter` through your
application's browser configuration; the socket client converts an HTTP(S) URL
to WS(S). Keep infrastructure imports out of the browser. Preserve existing
resource IDs and object names when migrating an already deployed Worker.

```ts
// client.ts — browser only
import { Effect, Layer, Stream } from 'effect';
import { Headers } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import {
  client as websocketClient,
  keepSubscribed,
} from '@kestack/rpc-toolkit/rpc/websocket';
import { Access, Counter } from './contract.js';

export const watchCounter = (
  url: string,
  getToken: () => string,
  onValue: (value: number) => void,
) =>
  Effect.gen(function* () {
    const client = yield* RpcClient.make(Counter);
    yield* keepSubscribed(() => client.watch()).pipe(
      Stream.runForEach((value) => Effect.sync(() => onValue(value))),
    );
  }).pipe(
    Effect.provide(
      Layer.merge(
        websocketClient(Counter, { url }),
        Access.client(({ request, next }) =>
          next({
            ...request,
            headers: Headers.fromInput({ authorization: getToken() }),
          }),
        ),
      ),
    ),
    Effect.scoped,
  );
```

Run `watchCounter` in the application's Effect runtime and interrupt it when the
consumer unmounts. Declared errors propagate to that runtime; cancellation stops
subscription restart. RPC headers above travel in RPC messages, not as custom
browser WebSocket upgrade headers. Hibernation reuses the original headers;
reconnect invokes `getToken` again. This counter illustrates checkpointing, not
exactly-once delivery or durable scheduling while the object is asleep.
