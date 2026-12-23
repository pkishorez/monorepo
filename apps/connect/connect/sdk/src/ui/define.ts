import { Context } from 'effect';
import type { Effect, Layer } from 'effect';
import type { RpcClient, Rpc, RpcGroup } from 'effect/rpc';
import type { ComponentType } from 'react';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import type { connection } from '@kestack/rpc-toolkit/rpc/websocket';
import type { Pattern } from '../connect/index.ts';
import type { Refused } from '../app-contract/index.ts';

export class Haptics extends Context.Service<
  Haptics,
  { readonly play: (pattern: Pattern) => Effect.Effect<void, Refused> }
>()('ConnectSdk/ui/Haptics') {}

export type AppServerConnection = connection;

export type AppUiServices =
  | RpcClient.Protocol
  | RpcClient.ConnectionHooks
  | AppServerConnection
  | Haptics
  | ReplicaStorage;

export interface AppUiDefinition<Rpcs extends Rpc.Any = Rpc.Any> {
  readonly contract: RpcGroup.RpcGroup<Rpcs>;
  readonly app: (sdk: Layer.Layer<AppUiServices>) => ComponentType;
}

export const defineAppUi = <Rpcs extends Rpc.Any>(
  definition: AppUiDefinition<Rpcs>,
): AppUiDefinition<Rpcs> => definition;

export type { Pattern };
