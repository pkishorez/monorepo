import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { HttpServerRequest } from 'effect/http';
import type {
  FakeDurableObject,
  FakeSocket,
} from '../rpc/transport/websocket/server/durable-object/fake/index.ts';
import type { server } from '../rpc/transport/websocket/server/durable-object/index.ts';

export type Server = Effect.Success<ReturnType<typeof server>>;

export const inside = <A, E>(
  { state }: FakeDurableObject,
  effect: Effect.Effect<A, E, any>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provideService(Cloudflare.DurableObjectState, state),
      Effect.provideService(
        HttpServerRequest.HttpServerRequest,
        HttpServerRequest.fromWeb(new Request('https://test/rpc')),
      ),
    ) as Effect.Effect<A, E>,
  );

export const open = async (object: FakeDurableObject, server: Server) => {
  await inside(object, server.fetch);
  return object.sockets.at(-1)!;
};

export const send = (server: Server, { socket }: FakeSocket, data: string) =>
  Effect.runPromise(server.webSocketMessage(socket, data));

export const watch = (id: string, headers: Array<[string, string]> = []) =>
  JSON.stringify({ _tag: 'Request', id, tag: 'watch', payload: null, headers });
