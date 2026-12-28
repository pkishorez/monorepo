import { Context, Layer, ManagedRuntime } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { ConnectUiForAppUi } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';

export class ConnectUi extends Context.Service<
  ConnectUi,
  RpcClient.FromGroup<typeof ConnectUiForAppUi, RpcClientError.RpcClientError>
>()('World/ConnectUi') {}

export const connect = (port: MessagePort, world: Layer.Layer<never>) =>
  ManagedRuntime.make(
    Layer.effect(ConnectUi)(RpcClient.make(ConnectUiForAppUi)).pipe(
      Layer.provide(client(ConnectUiForAppUi, port)),
      Layer.provideMerge(world),
    ),
  );
