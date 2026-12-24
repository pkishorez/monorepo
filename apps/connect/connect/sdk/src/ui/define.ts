import type { Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { ComponentType } from 'react';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import type { AppServers, Computers } from './computers/index.ts';
import type { Files, FullScreen, Haptics } from './device/index.ts';

/** What an App's UI may use, all of it in the Layer `app` is given. */
export type AppUiServices =
  | Computers
  | AppServers
  | Files
  | FullScreen
  | Haptics
  | ReplicaStorage;

export interface AppUiDefinition<Rpcs extends Rpc.Any = Rpc.Any> {
  readonly contract: RpcGroup.RpcGroup<Rpcs>;
  readonly app: (sdk: Layer.Layer<AppUiServices>) => ComponentType;
}

export const defineAppUi = <Rpcs extends Rpc.Any>(
  definition: AppUiDefinition<Rpcs>,
): AppUiDefinition<Rpcs> => definition;
