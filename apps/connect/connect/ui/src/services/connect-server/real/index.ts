import { Context, Effect, Layer, RcMap, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Refused } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import {
  AgentRefused,
  ConnectServer,
  ConnectServerUnreachable,
  DataNotDeleted,
  FolderUnreadable,
  NotBuilding,
} from '../contract/index.ts';
import type { Reach } from '../contract/index.ts';

const TO_CHECK = '10 seconds';
const TO_READ = '20 seconds';
const TO_FINISH = '70 seconds';

const unreachable = (message: string) =>
  new ConnectServerUnreachable({ message });

const notBuilding = ({ why }: { readonly why: string }) =>
  Effect.fail(new NotBuilding({ message: why }));

const agentRefused = ({ why }: { readonly why: string }) =>
  Effect.fail(new AgentRefused({ message: why }));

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
    const watch = <A>(
      at: Reach,
      call: (
        server: Asked['Service'],
      ) => Stream.Stream<A, Refused | RpcClientError.RpcClientError>,
    ) =>
      Stream.unwrap(Effect.map(RcMap.get(connections, at), call)).pipe(
        Stream.mapError((error) =>
          error._tag === 'Refused' ? unreachable(error.why) : dropped(at),
        ),
        Stream.catchDefect((defect) => Stream.fail(unreachable(`${defect}`))),
      );
    return {
      apps: { watch: (at) => watch(at, (server) => server['Apps.Watch']()) },
      agents: {
        watch: (at) => watch(at, (server) => server['Agents.Watch']()),
        add: (at, agent) =>
          ask(at, TO_READ, (server) =>
            server['Agents.Add'](agent).pipe(
              Effect.catchTag('Refused', agentRefused),
            ),
          ),
        change: (at, agentId, change) =>
          ask(at, TO_READ, (server) =>
            server['Agents.Change']({ agentId, change }).pipe(
              Effect.catchTag('Refused', agentRefused),
            ),
          ),
        check: (at, agentId) =>
          ask(at, TO_FINISH, (server) =>
            server['Agents.Check']({ agentId }).pipe(
              Effect.catchTag('Refused', agentRefused),
            ),
          ),
        remove: (at, agentId) =>
          ask(at, TO_READ, (server) =>
            server['Agents.Remove']({ agentId }).pipe(
              Effect.catchTag('Refused', agentRefused),
            ),
          ),
        restore: (at, agentId) =>
          ask(at, TO_READ, (server) =>
            server['Agents.Restore']({ agentId }).pipe(
              Effect.catchTag('Refused', agentRefused),
            ),
          ),
      },
      appData: {
        delete: (at, appId) =>
          ask(at, TO_FINISH, (server) =>
            server['AppData.Delete']({ appId }).pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(new DataNotDeleted({ message: why })),
              ),
            ),
          ),
      },
      folders: {
        get: (at, path, lookingFor) =>
          ask(at, TO_READ, (server) =>
            server['Folders.Get']({ path, lookingFor }).pipe(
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
