import { Effect, Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import {
  ConnectUi,
  connectUiLayer,
  toldComputersLayer,
} from '../connect-ui.ts';
import { appServersLayer, computersLayer } from '../computers/index.ts';
import type { AppUiServices } from '../define.ts';
import {
  filesLayer,
  fullScreenLayer,
  hapticsLayer,
  safeAreaLayer,
} from '../device/index.ts';

const storageLayer = Layer.unwrap(Effect.map(ConnectUi, ReplicaRpc.layer));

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
    Layer.provide(connectUiLayer(port)),
  );
