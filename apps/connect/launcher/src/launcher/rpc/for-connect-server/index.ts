import { Effect, Layer } from 'effect';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import {
  LauncherForConnectServerAnswers,
  PATH,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import type { Setup } from '@kestack/connect-contracts/launcher/for-connect-server';
import { about } from './about.ts';

const wrongKey = Effect.fail(
  new Refused({ why: 'This is not a key the Launcher gave' }),
);

export const handlersForConnectServer = (launcher: {
  readonly key: string;
  readonly setup: Effect.Effect<Setup, string>;
  readonly checkWithCloud: Effect.Effect<void>;
}) =>
  RpcServer.layerHttp({
    group: LauncherForConnectServerAnswers,
    path: PATH,
    protocol: 'http',
  }).pipe(
    Layer.provide(
      LauncherForConnectServerAnswers.toLayer({
        About: () => Effect.succeed({ ...about, ...PROVIDED }),
        'Setup.Get': ({ key }) =>
          key === launcher.key
            ? Effect.mapError(launcher.setup, (why) => new Refused({ why }))
            : wrongKey,
        'Cloud.Check': () => launcher.checkWithCloud,
      }),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
  );
