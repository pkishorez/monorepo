import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import {
  LauncherForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { about } from '../../about.ts';

export const forConnectServer = (launcher: {
  readonly connectIsReady: Effect.Effect<void>;
  readonly checkForUpdate: Effect.Effect<void>;
}) =>
  RpcServer.layerHttp({
    group: LauncherForConnectServer,
    path: PATH,
    protocol: 'http',
  }).pipe(
    Layer.provide(
      LauncherForConnectServer.toLayer({
        About: () => Effect.succeed({ ...about, version: VERSION }),
        ReportReady: () => launcher.connectIsReady,
        CheckForUpdate: () => launcher.checkForUpdate,
      }),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
  );
