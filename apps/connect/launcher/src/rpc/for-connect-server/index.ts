import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import {
  LauncherForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { about } from '../../about.ts';

export const forConnectServer = RpcServer.layerHttp({
  group: LauncherForConnectServer,
  path: PATH,
  protocol: 'http',
}).pipe(
  Layer.provide(
    LauncherForConnectServer.toLayer({
      About: () => Effect.succeed({ ...about, version: VERSION }),
    }),
  ),
  Layer.provide(RpcSerialization.layerNdjson),
);
