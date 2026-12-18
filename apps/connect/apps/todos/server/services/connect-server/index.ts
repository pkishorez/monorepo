import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  ConnectServerForAppServer,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import { client } from '@kestack/rpc-toolkit/rpc/http';

export const aboutConnectServer = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(ConnectServerForAppServer), (answerer) =>
      answerer.About(),
    ),
  ).pipe(
    Effect.provide(client(ConnectServerForAppServer, { url: `${url}${PATH}` })),
  );
