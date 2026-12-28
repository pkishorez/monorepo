import { Effect, Fiber, Layer, Schema, Stream } from 'effect';
import { Headers } from 'effect/http';
import { Rpc as EffectRpc, RpcClient, RpcGroup } from 'effect/rpc';
import { expect, it, vi } from 'vitest';
import {
  fakeDurableObject,
  workerdGlobals,
  type FakeSocket,
} from '../rpc/transport/websocket/server/durable-object/fake/index.ts';
import { server as durableServer } from '../rpc/transport/websocket/server/durable-object/index.ts';
import { middleware } from '../rpc/index.ts';
import {
  checkpoint as websocketCheckpoint,
  client as websocketClient,
  InvocationKind,
  keepSubscribed,
} from '../rpc/transport/websocket/index.ts';
import { inside, open, send } from './harness.ts';

it('connects the socket client to the hibernating server and refreshes Middleware credentials on reconnect', async () => {
  for (const [name, value] of Object.entries(workerdGlobals))
    vi.stubGlobal(name, value);
  const Access = middleware<boolean>()('wire/Access', { client: true });
  const Group = Access.with(true)(
    RpcGroup.make(
      EffectRpc.make('watch', { success: Schema.Number, stream: true }),
    ),
  );
  let token = 'first';
  let starts = 0;
  const calls: Array<{ token: string | undefined; kind: string }> = [];
  const sockets: TestWebSocket[] = [];
  const errors: unknown[] = [];
  const object = fakeDurableObject();
  const server = await inside(
    object,
    durableServer(
      Group,
      Layer.merge(
        Access.layer(({ headers }) =>
          Effect.gen(function* () {
            calls.push({
              token: headers.authorization,
              kind: yield* InvocationKind,
            });
          }),
        ),
        Group.toLayer({
          watch: () =>
            Stream.unwrap(
              Effect.gen(function* () {
                const checkpoint = yield* websocketCheckpoint(Schema.Number);
                yield* checkpoint.put(++starts).pipe(Effect.orDie);
                return Stream.make(starts).pipe(Stream.concat(Stream.never));
              }),
            ),
        }),
      ),
    ),
  );

  class TestWebSocket extends EventTarget {
    readyState = 1;
    readonly far: Promise<FakeSocket>;
    constructor() {
      super();
      sockets.push(this);
      this.far = open(object, server).then((far) => {
        far.onSent = (data) =>
          this.dispatchEvent(new MessageEvent('message', { data }));
        return far;
      });
    }
    send(data: string | Uint8Array) {
      void this.far
        .then((far) =>
          send(
            server,
            far,
            typeof data === 'string' ? data : new TextDecoder().decode(data),
          ),
        )
        .catch((error) => errors.push(error));
    }
    close(code = 1000) {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.dispatchEvent(
        Object.assign(new Event('close'), { code, reason: 'test disconnect' }),
      );
      void this.far
        .then(({ socket }) =>
          Effect.runPromise(
            server.webSocketClose(socket, code, 'test disconnect'),
          ),
        )
        .catch((error) => errors.push(error));
    }
  }
  vi.stubGlobal('WebSocket', TestWebSocket);
  const values: number[] = [];
  const fiber = Effect.runFork(
    Effect.gen(function* () {
      const client = yield* RpcClient.make(Group);
      yield* keepSubscribed(() => client.watch()).pipe(
        Stream.runForEach((value) =>
          Effect.sync(() => {
            values.push(value);
          }),
        ),
      );
    }).pipe(
      Effect.provide(
        Layer.merge(
          websocketClient(Group, { url: 'ws://test/rpc' }),
          Access.client(({ request, next }) =>
            next({
              ...request,
              headers: Headers.fromInput({ authorization: token }),
            }),
          ),
        ),
      ),
      Effect.scoped,
    ),
  );
  try {
    await vi.waitFor(() => expect(values).toEqual([1]));
    token = 'refreshed';
    sockets[0]!.close();
    await vi.waitFor(() => expect(values).toEqual([1, 2]), { timeout: 5000 });
    expect(calls).toEqual([
      { token: 'first', kind: 'fresh' },
      { token: 'refreshed', kind: 'fresh' },
    ]);
    expect(errors).toEqual([]);
  } finally {
    await Effect.runPromise(Fiber.interrupt(fiber));
    for (const socket of sockets) socket.close();
    vi.unstubAllGlobals();
  }
});
