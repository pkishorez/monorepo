import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { ConnectServer, ConnectServerUnreachable } from '../contract/index.ts';

const PATIENCE = '10 seconds';

const unreachable = (message: string) =>
  Effect.fail(new ConnectServerUnreachable({ message }));

export const connectServerLayer = Layer.succeed(ConnectServer)({
  hello: ({ address, key }) =>
    Effect.flatMap(RpcClient.make(ConnectServerForConnectUi), (server) =>
      server.Hello(),
    ).pipe(
      Effect.provide(
        client(ConnectServerForConnectUi, {
          url: `${address}${PATH}`,
          key,
          retryTransientErrors: false,
        }),
      ),
      Effect.scoped,
      Effect.catchTag('RpcClientError', () =>
        unreachable(`Could not open a connection to ${address}`),
      ),
      Effect.catchDefect((defect) => unreachable(`${defect}`)),
      Effect.timeoutOrElse({
        duration: PATIENCE,
        orElse: () => unreachable(`No answer from ${address} in ${PATIENCE}`),
      }),
    ),
});
