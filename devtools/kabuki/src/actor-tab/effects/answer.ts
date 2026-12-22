import { Deferred, Effect, Layer, Ref } from 'effect';
import { NetAddress } from 'effect/net';
import { RpcServer } from 'effect/rpc';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { Socket, SocketServer } from 'effect/socket';
import { ServedRpcs, serialization } from '../../server/rpc/contract/index.ts';

type Answers = Rpc.ToHandler<RpcGroup.Rpcs<typeof ServedRpcs>>;

const OPENING = '5 seconds';

const oneSocket = (socket: Socket.Socket, ended: Deferred.Deferred<void>) =>
  Layer.succeed(SocketServer.SocketServer)(
    SocketServer.SocketServer.of({
      address: NetAddress.inetAddressUnsafe(NetAddress.loopbackAddresses[0], 0),
      run: (handler) =>
        Effect.exit(handler(socket)).pipe(
          Effect.andThen(Deferred.succeed(ended, undefined)),
          Effect.andThen(Effect.never),
        ),
    }),
  );

export const answerAt = <R>(
  url: string,
  answers: Layer.Layer<Answers, never, R>,
): Effect.Effect<boolean, never, R> =>
  Effect.scoped(
    Effect.gen(function* () {
      const opened = yield* Ref.make(false);
      const ended = yield* Deferred.make<void>();
      const made: Array<globalThis.WebSocket> = [];
      const dialed = yield* Socket.makeWebSocket(url, {
        openTimeout: OPENING,
      }).pipe(
        Effect.provideService(Socket.WebSocketConstructor, (to, protocols) => {
          const line = new globalThis.WebSocket(to, protocols as string[]);
          made.push(line);
          return line;
        }),
      );
      const socket = Socket.make({
        reader: dialed.reader.pipe(Effect.tap(() => Ref.set(opened, true))),
        writer: dialed.writer,
      });
      yield* Layer.build(
        RpcServer.layer(ServedRpcs, { disableFatalDefects: true }).pipe(
          Layer.provide(answers),
          Layer.provide(RpcServer.layerProtocolSocketServer),
          Layer.provide([serialization, oneSocket(socket, ended)]),
        ),
      );
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => made.forEach((line) => line.close())),
      );
      yield* Deferred.await(ended);
      return yield* Ref.get(opened);
    }),
  );
