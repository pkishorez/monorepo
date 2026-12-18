import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  LauncherForConnectServer,
  PATH,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';

export const launcherLayer = (url: string) =>
  Layer.effect(Launcher)(
    Effect.map(RpcClient.make(LauncherForConnectServer), (answerer) => ({
      about: answerer
        .About()
        .pipe(Effect.mapError(() => new LauncherUnreachable())),
    })),
  ).pipe(
    Layer.provide(client(LauncherForConnectServer, { url: `${url}${PATH}` })),
  );
