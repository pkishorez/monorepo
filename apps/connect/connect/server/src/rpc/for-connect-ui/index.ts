import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { about } from '../../about.ts';

export const forConnectUi = RpcServer.layerHttp({
  group: ConnectServerForConnectUi,
  path: PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(
    ConnectServerForConnectUi.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
    }),
  ),
  Layer.provide(RpcSerialization.layerNdjson),
);
