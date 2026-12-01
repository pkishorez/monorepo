import { Context, Effect, Layer, type Scope, type Stream } from 'effect';
import { RpcClient, type Rpc, type RpcGroup } from 'effect/rpc';
import type { Origins } from '../http/link/contract/index.js';
import type { PluginStatus } from '../server/rpc/heartbeat/contract/index.js';
import type { PluginContract, PluginTools } from './plugin.js';

export interface PluginInstance {
  readonly computer: string;
  readonly computerName: string;
  readonly name: string;
  readonly status: PluginStatus | null;
  readonly reachable: boolean;
}

export interface PluginInstances {
  readonly instances: ReadonlyArray<PluginInstance>;
  readonly origins: Origins;
  readonly savedAt: number;
  readonly live: boolean;
}

export interface InstanceAt {
  readonly computer: string;
  readonly name: string;
}

export interface PluginLinksService {
  readonly instances: (plugin: string) => Stream.Stream<PluginInstances>;
  readonly protocol: (
    plugin: string,
    at: InstanceAt,
  ) => Layer.Layer<RpcClient.Protocol>;
}

export class PluginLinks extends Context.Service<
  PluginLinks,
  PluginLinksService
>()('@kestack/connect/PluginLinks') {}

export const instancesOf = <Rpcs extends Rpc.Any, Tools extends PluginTools>(
  of: PluginContract<Rpcs, Tools>,
): Effect.Effect<Stream.Stream<PluginInstances>, never, PluginLinks> =>
  Effect.map(PluginLinks, (links) => links.instances(of.name));

export const clientOf = <Rpcs extends Rpc.Any, Tools extends PluginTools>(
  of: PluginContract<Rpcs, Tools>,
  at: InstanceAt,
): Effect.Effect<
  RpcClient.FromGroup<RpcGroup.RpcGroup<Rpcs>>,
  never,
  PluginLinks | Scope.Scope
> =>
  Effect.gen(function* () {
    const links = yield* PluginLinks;
    const protocol = yield* Layer.build(links.protocol(of.name, at));
    return yield* RpcClient.make(of.api).pipe(Effect.provideContext(protocol));
  });
