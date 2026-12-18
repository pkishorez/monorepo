import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import {
  ConnectServerForAppServer,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import { about } from '../../about.ts';

export const forAppServer = RpcServer.layerHttp({
  group: ConnectServerForAppServer,
  path: PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(
    ConnectServerForAppServer.toLayer({ About: () => Effect.succeed(about) }),
  ),
  Layer.provide(RpcSerialization.layerNdjson),
);
