import { Effect, Layer } from 'effect';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import {
  ConnectUi,
  connectUiLayer,
  toldComputersLayer,
} from '../connect-ui.ts';
import {
  appServersLayer,
  computersLayer,
  thingsLayer,
} from '../computers/index.ts';
import type { AnyAppContract } from '../../app-contract/index.ts';
import type { AppUiServices } from '../define.ts';
import {
  feltMomentsLayer,
  filesLayer,
  hapticsLayer,
  safeAreaLayer,
  screenLayer,
  updatesLayer,
} from '../device/index.ts';

const storageLayer = Layer.unwrap(Effect.map(ConnectUi, ReplicaRpc.layer));

export const appUiLayer = (
  contract: AnyAppContract,
  port: Port,
  page?: HTMLElement,
): Layer.Layer<AppUiServices> =>
  Layer.mergeAll(
    appServersLayer(contract),
    thingsLayer.pipe(Layer.provideMerge(computersLayer)),
    filesLayer,
    hapticsLayer,
    feltMomentsLayer,
    screenLayer,
    updatesLayer,
    page === undefined ? Layer.empty : safeAreaLayer(page),
  ).pipe(
    Layer.provideMerge(storageLayer),
    Layer.provide(toldComputersLayer),
    Layer.provide(connectUiLayer(port)),
  );
