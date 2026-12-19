import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  ConnectServerForAppServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';

export const aboutConnectServer = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(ConnectServerForAppServer), (answerer) =>
      Effect.map(answerer.About(), checkAbout(VERSION)),
    ),
  ).pipe(
    Effect.provide(client(ConnectServerForAppServer, { url: `${url}${PATH}` })),
  );
