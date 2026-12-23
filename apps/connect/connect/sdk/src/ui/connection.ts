import {
  Context,
  Effect,
  Layer,
  Option,
  Stream,
  SubscriptionRef,
} from 'effect';
import { RpcClient } from 'effect/rpc';
import type { Rpc, RpcClientError, RpcGroup } from 'effect/rpc';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { client as portClient } from '@kestack/rpc-toolkit/rpc/message-port';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { client as socketClient } from '@kestack/rpc-toolkit/rpc/websocket';
import { CloudUiForAppUi } from '../connect/index.ts';
import type { AppServer } from '../connect/index.ts';
import { APP_PATH, Refused } from '../app-contract/index.ts';
import { Haptics } from './define.ts';
import type { AppUiServices } from './define.ts';

class CloudUi extends Context.Service<
  CloudUi,
  RpcClient.FromGroup<typeof CloudUiForAppUi, RpcClientError.RpcClientError>
>()('ConnectSdk/ui/CloudUi') {}

class LatestServer extends Context.Service<
  LatestServer,
  Effect.Effect<AppServer>
>()('ConnectSdk/ui/LatestServer') {}

const cloudUiLayer = (port: Port) =>
  Layer.effect(CloudUi, RpcClient.make(CloudUiForAppUi)).pipe(
    Layer.provide(portClient(CloudUiForAppUi, port)),
  );

const latestServerLayer = Layer.effect(
  LatestServer,
  Effect.gen(function* () {
    const cloudUi = yield* CloudUi;
    const latest = yield* SubscriptionRef.make<AppServer | null>(null);
    yield* Effect.forkScoped(
      Stream.runForEach(cloudUi.AppServer(), (server) =>
        SubscriptionRef.set(latest, server),
      ),
    );
    return Stream.runHead(
      Stream.filter(
        SubscriptionRef.changes(latest),
        (server): server is AppServer => server !== null,
      ),
    ).pipe(Effect.map(Option.getOrThrow));
  }),
);

const hapticsLayer = Layer.effect(
  Haptics,
  Effect.map(CloudUi, (cloudUi) => ({
    play: (pattern) =>
      cloudUi.PlayHaptic({ pattern }).pipe(
        Effect.catchTag('Refused', ({ why }) =>
          Effect.fail(new Refused({ why })),
        ),
        Effect.catchTag('RpcClientError', ({ message }) =>
          Effect.fail(new Refused({ why: message })),
        ),
      ),
  })),
);

const appServerProtocol = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
) =>
  Layer.unwrap(
    Effect.map(LatestServer, (latest) =>
      socketClient(contract, {
        url: Effect.map(latest, ({ url }) => `${url}${APP_PATH}`),
        key: Effect.map(latest, ({ key }) => key),
      }),
    ),
  );

export const appUiLayer = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
  port: Port,
): Layer.Layer<AppUiServices> =>
  Layer.mergeAll(
    appServerProtocol(contract).pipe(Layer.provide(latestServerLayer)),
    hapticsLayer,
    ReplicaMemory.layer(),
  ).pipe(Layer.provide(cloudUiLayer(port)));
