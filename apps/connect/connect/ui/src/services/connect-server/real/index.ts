import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import {
  ConnectServer,
  ConnectServerUnreachable,
  DataNotDeleted,
} from '../contract/index.ts';
import type { Reach } from '../contract/index.ts';

const PATIENCE = '10 seconds';

type Asked = RpcClient.FromGroup<
  typeof ConnectServerForConnectUi,
  RpcClientError.RpcClientError
>;

const unreachable = (message: string) =>
  new ConnectServerUnreachable({ message });

const connection = ({ address, key }: Reach) =>
  client(ConnectServerForConnectUi, {
    url: `${address}${PATH}`,
    key,
    retryTransientErrors: false,
  });

const ask = <A, E>(
  at: Reach,
  call: (server: Asked) => Effect.Effect<A, E | RpcClientError.RpcClientError>,
) =>
  Effect.flatMap(RpcClient.make(ConnectServerForConnectUi), call).pipe(
    Effect.provide(connection(at)),
    Effect.scoped,
    Effect.catchTag('RpcClientError', () =>
      Effect.fail(unreachable(`Could not open a connection to ${at.address}`)),
    ),
    Effect.catchDefect((defect) => Effect.fail(unreachable(`${defect}`))),
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () =>
        Effect.fail(unreachable(`No answer from ${at.address} in ${PATIENCE}`)),
    }),
  );

export const connectServerLayer = Layer.succeed(ConnectServer)({
  hello: (at) => ask(at, (server) => server.Hello()),
  checkWithCloud: (at) => ask(at, (server) => server.CheckWithCloud()),
  deleteData: (at, id) =>
    ask(at, (server) =>
      server
        .DeleteData({ id })
        .pipe(
          Effect.catchTag('Refused', ({ why }) =>
            Effect.fail(new DataNotDeleted({ message: why })),
          ),
        ),
    ),
  apps: (at) =>
    Stream.unwrap(
      Effect.map(RpcClient.make(ConnectServerForConnectUi), (server) =>
        server.Apps(),
      ),
    ).pipe(
      Stream.provide(connection(at)),
      Stream.catchTag('RpcClientError', () =>
        Stream.fail(
          unreachable(`Could not open a connection to ${at.address}`),
        ),
      ),
      Stream.catchDefect((defect) => Stream.fail(unreachable(`${defect}`))),
    ),
});
