import { Context } from 'effect';
import type { Effect, Layer } from 'effect';
import type { HttpServer } from 'effect/http';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { Broadcaster } from '@kestack/std-toolkit/core';
import type { StdTableHandle, StdTableService } from '@kestack/std-toolkit/db';

export class AppData extends Context.Service<
  AppData,
  { readonly folder: string }
>()('ConnectSdk/server/AppData') {}

export interface AppServerDefinition<
  Rpcs extends Rpc.Any = Rpc.Any,
  Name extends string = string,
> {
  readonly contract: RpcGroup.RpcGroup<Rpcs>;
  readonly table: StdTableHandle<Name>;
  readonly handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    never,
    AppData | StdTableService<Name> | Broadcaster
  >;
}

export const defineAppServer = <Rpcs extends Rpc.Any, Name extends string>(
  definition: AppServerDefinition<Rpcs, Name>,
): AppServerDefinition<Rpcs, Name> => definition;

export interface AppTableBinding<Name extends string> {
  readonly layer: Layer.Layer<StdTableService<Name>>;
  readonly setup: Effect.Effect<void, unknown>;
}

export interface AppServerGiven {
  readonly connect: { readonly url: string; readonly pass: string };
  readonly listen: (
    port: number,
  ) => Layer.Layer<HttpServer.HttpServer, unknown>;
  readonly bindTable: <Name extends string>(
    table: StdTableHandle<Name>,
    dataFolder: string,
  ) => AppTableBinding<Name>;
}
