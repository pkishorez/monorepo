import { Context, Data, Effect, Layer } from 'effect';
import type { McpServer } from 'effect/ai';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { IDBTableSource } from '@kestack/std-toolkit/db/idb';
import type { PluginFolders } from '../http/plugin/contract/index.js';

export type PluginTableSource<Name extends string> = IDBTableSource<Name>;

export class PluginCannotRun extends Data.TaggedError('PluginCannotRun')<{
  readonly why: string;
}> {}

export interface PluginHostService {
  readonly name: string;
  readonly folders: PluginFolders | null;
  readonly table: <Name extends string>(
    table: PluginTableSource<Name>,
  ) => Layer.Layer<StdTableService<Name>, PluginCannotRun>;
  readonly step: (step: string) => Effect.Effect<void>;
}

export class PluginHost extends Context.Service<
  PluginHost,
  PluginHostService
>()('@kestack/connect/PluginHost') {}

export interface PluginContract<Rpcs extends Rpc.Any> {
  readonly name: string;
  readonly about: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly mcp: boolean;
  readonly computers: 'one' | 'several';
  readonly ui: boolean;
}

export interface PluginServer<Rpcs extends Rpc.Any, S, E> {
  readonly contract: PluginContract<Rpcs>;
  readonly services: Layer.Layer<S, E | PluginCannotRun, PluginHost>;
  readonly api: Layer.Layer<Rpc.ToHandler<Rpcs>, E, S>;
  readonly mcp: Layer.Layer<never, E, S | McpServer.McpServer> | null;
}

export type AnyPluginServer = PluginServer<any, any, any>;

const contract = <Rpcs extends Rpc.Any>(
  definition: PluginContract<Rpcs>,
): PluginContract<Rpcs> => definition;

const server = <Rpcs extends Rpc.Any, S, E>(
  of: PluginContract<Rpcs>,
  parts: {
    readonly services: Layer.Layer<S, E | PluginCannotRun, PluginHost>;
    readonly api: Layer.Layer<Rpc.ToHandler<Rpcs>, E, S>;
    readonly mcp?: Layer.Layer<never, E, S | McpServer.McpServer>;
  },
): PluginServer<Rpcs, S, E> => ({
  contract: of,
  services: parts.services,
  api: parts.api,
  mcp: parts.mcp ?? null,
});

const table = <Name extends string>(
  source: PluginTableSource<Name>,
): Layer.Layer<StdTableService<Name>, PluginCannotRun, PluginHost> =>
  Layer.unwrap(Effect.map(PluginHost, (host) => host.table(source)));

const step = (text: string): Effect.Effect<void, never, PluginHost> =>
  Effect.flatMap(PluginHost, (host) => host.step(text));

const cannotRun = (why: string) => new PluginCannotRun({ why });

export const Plugin = { contract, server, table, step, cannotRun } as const;
