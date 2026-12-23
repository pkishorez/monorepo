import { Effect, Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { appServersLayer } from './app-servers.ts';
import { CloudUi, cloudUiLayer, toldComputersLayer } from './cloud-ui.ts';
import { computersLayer } from './computers.ts';
import type { AppUiServices } from './define.ts';
import { fullScreenLayer, hapticsLayer, safeAreaLayer } from './device.ts';
import { filesLayer } from './files.ts';

const storageLayer = Layer.unwrap(Effect.map(CloudUi, ReplicaRpc.layer));

export const appUiLayer = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
  port: Port,
  page?: HTMLElement,
): Layer.Layer<AppUiServices> =>
  Layer.mergeAll(
    appServersLayer(contract),
    computersLayer,
    filesLayer,
    fullScreenLayer,
    hapticsLayer,
    page === undefined ? Layer.empty : safeAreaLayer(page),
  ).pipe(
    Layer.provideMerge(storageLayer),
    Layer.provide(toldComputersLayer),
    Layer.provide(cloudUiLayer(port)),
  );
