import { Effect, Layer, type Scope } from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import { client, server } from '@kestack/rpc-toolkit/rpc/message-port';

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

export const across = <R extends Rpc.Any>(
  group: RpcGroup.RpcGroup<R>,
  handlers: Layer.Layer<Rpc.ToHandler<R>>,
): Effect.Effect<RpcClient.RpcClient<R, RpcClientError>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* channel;
    yield* Layer.build(
      server(group, port2).pipe(Layer.provide(handlers)) as Layer.Layer<never>,
    );
    const context = yield* Layer.build(client(group, port1));
    return yield* RpcClient.make(group).pipe(Effect.provideContext(context));
  });

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));
