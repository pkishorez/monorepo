import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

export const connectServerLayer = (url: string) =>
  Layer.effect(ConnectServer)(
    Effect.map(RpcClient.make(ConnectServerForConnectUi), (answerer) => ({
      about: answerer.About().pipe(
        Effect.map(checkAbout(VERSION)),
        Effect.mapError(() => new ConnectServerUnreachable()),
      ),
    })),
  ).pipe(
    Layer.provide(client(ConnectServerForConnectUi, { url: `${url}${PATH}` })),
  );
