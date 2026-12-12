import { Effect, Layer, Schema } from 'effect';
import { Headers } from 'effect/http';
import { RpcClient, RpcServer, RpcMessage } from 'effect/rpc';
import type { Rpc, RpcGroup, RpcSerialization } from 'effect/rpc';
import { withExitObservers } from '../on-exit/index.ts';

const codecFor = Schema.toType as unknown as RpcSerialization.CodecFor;

const protocol = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
): Layer.Layer<
  RpcClient.Protocol,
  never,
  Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs>
> =>
  Layer.effect(
    RpcClient.Protocol,
    RpcClient.Protocol.make(
      Effect.fnUntraced(function* (writeResponse) {
        const server = yield* RpcServer.makeNoSerialization(group, {
          onFromServer: (response) => {
            switch (response._tag) {
              case 'Chunk':
                return writeResponse(response.clientId, {
                  _tag: 'Chunk',
                  requestId: response.requestId,
                  values: response.values,
                });
              case 'Exit':
                return writeResponse(response.clientId, {
                  _tag: 'Exit',
                  requestId: response.requestId,
                  exit: response.exit as never,
                });
              case 'Defect':
                return writeResponse(response.clientId, {
                  _tag: 'Defect',
                  defect: response.defect,
                });
              case 'ClientEnd':
                return Effect.void;
            }
          },
        });

        const send = (
          clientId: number,
          message: RpcMessage.FromClientEncoded,
        ): Effect.Effect<void> => {
          switch (message._tag) {
            case 'Request':
              return server.write(clientId, {
                ...message,
                id: RpcMessage.RequestId(message.id),
                headers: Headers.fromInput(message.headers),
              } as RpcMessage.FromClient<Rpcs>);
            case 'Ack':
              return server.write(clientId, {
                _tag: 'Ack',
                requestId: RpcMessage.RequestId(message.requestId),
              });
            case 'Interrupt':
              return server.write(clientId, {
                _tag: 'Interrupt',
                requestId: RpcMessage.RequestId(message.requestId),
                interruptors: [],
              });
            case 'Eof':
              return server.write(clientId, message);
            case 'Ping':
              return Effect.void;
          }
        };

        return {
          send,
          supportsAck: true,
          supportsTransferables: false,
          codecFor,
        };
      }),
    ),
  );

/**
 * The `RpcClient.Protocol` for `group`, answered by `handlers` in this process.
 *
 * `handlers` are the group's handlers and server middleware. Build the client
 * on top with `RpcClient.make(group)`.
 */
export const client = <Rpcs extends Rpc.Any, E, R>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs>, E, R>,
): Layer.Layer<RpcClient.Protocol, E, R> =>
  withExitObservers(group)(protocol(group).pipe(Layer.provide(handlers)));
