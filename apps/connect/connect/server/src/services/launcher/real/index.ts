import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  LauncherForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';

export const launcherLayer = (url: string) =>
  Layer.effect(Launcher)(
    Effect.map(RpcClient.make(LauncherForConnectServer), (answerer) => ({
      about: answerer.About().pipe(
        Effect.map(checkAbout(VERSION)),
        Effect.mapError(() => new LauncherUnreachable()),
      ),
      reportReady: answerer
        .ReportReady()
        .pipe(Effect.mapError(() => new LauncherUnreachable())),
    })),
  ).pipe(
    Layer.provide(client(LauncherForConnectServer, { url: `${url}${PATH}` })),
  );
