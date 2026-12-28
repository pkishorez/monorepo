import { Context, Effect, Layer, RcMap, Stream } from 'effect';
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
  FolderUnreadable,
  NotBuilding,
} from '../contract/index.ts';
import type { Reach } from '../contract/index.ts';

const TO_CHECK = '10 seconds';
const TO_READ = '20 seconds';
const TO_DELETE = '70 seconds';

const unreachable = (message: string) =>
  new ConnectServerUnreachable({ message });

const notBuilding = ({ why }: { readonly why: string }) =>
  Effect.fail(new NotBuilding({ message: why }));

const dropped = ({ address }: Reach) =>
  unreachable(`Lost the connection to ${address}`);

class Asked extends Context.Service<
  Asked,
  RpcClient.FromGroup<
    typeof ConnectServerForConnectUi,
    RpcClientError.RpcClientError
  >
>()('ConnectUi/service/ConnectServer/Asked') {}

const connect = ({ address, key }: Reach) =>
  Effect.map(
    Layer.build(
      Layer.effect(Asked)(RpcClient.make(ConnectServerForConnectUi)).pipe(
        Layer.provide(
          client(ConnectServerForConnectUi, {
            url: `${address}${PATH}`,
            key,
            retryTransientErrors: false,
          }),
        ),
      ),
    ),
    Context.get(Asked),
  );

export const connectServerLayer = Layer.effect(ConnectServer)(
  Effect.gen(function* () {
    const connections = yield* RcMap.make({ lookup: connect });
    const ask = <A, E>(
      at: Reach,
      patience: '10 seconds' | '20 seconds' | '70 seconds',
      call: (
        server: Asked['Service'],
      ) => Effect.Effect<A, E | RpcClientError.RpcClientError>,
    ) =>
      Effect.flatMap(RcMap.get(connections, at), call).pipe(
        Effect.scoped,
        Effect.catchTag('RpcClientError', () => Effect.fail(dropped(at))),
        Effect.catchDefect((defect) => Effect.fail(unreachable(`${defect}`))),
        Effect.timeoutOrElse({
          duration: patience,
          orElse: () =>
            Effect.fail(
              unreachable(`No answer from ${at.address} in ${patience}`),
            ),
        }),
      );
    return {
      apps: {
        watch: (at) =>
          Stream.unwrap(
            Effect.map(RcMap.get(connections, at), (server) =>
              server['Apps.Watch'](),
            ),
          ).pipe(
            Stream.catchTag('RpcClientError', () => Stream.fail(dropped(at))),
            Stream.catchTag('Refused', ({ why }) =>
              Stream.fail(unreachable(why)),
            ),
            Stream.catchDefect((defect) =>
              Stream.fail(unreachable(`${defect}`)),
            ),
          ),
      },
      appData: {
        delete: (at, appId) =>
          ask(at, TO_DELETE, (server) =>
            server['AppData.Delete']({ appId }).pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(new DataNotDeleted({ message: why })),
              ),
            ),
          ),
      },
      folders: {
        get: (at, path) =>
          ask(at, TO_READ, (server) =>
            server['Folders.Get']({ path }).pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(new FolderUnreadable({ message: why })),
              ),
            ),
          ),
      },
      localApps: {
        reload: (at, appId) =>
          ask(at, TO_CHECK, (server) =>
            server['LocalApps.Reload']({ appId }).pipe(
              Effect.catchTag('Refused', notBuilding),
            ),
          ),
        stop: (at, appId) =>
          ask(at, TO_CHECK, (server) =>
            server['LocalApps.Stop']({ appId }).pipe(
              Effect.catchTag('Refused', notBuilding),
            ),
          ),
      },
      cloud: {
        check: (at) =>
          ask(at, TO_CHECK, (server) =>
            server['Cloud.Check']().pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(unreachable(why)),
              ),
            ),
          ),
      },
    };
  }),
);
