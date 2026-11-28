import { Context, Effect, Layer, type Scope, type Stream } from 'effect';
import { RpcClient, type Rpc, type RpcGroup } from 'effect/rpc';
import type { PluginStatus } from '../server/rpc/heartbeat/contract/index.js';
import type { PluginContract } from './plugin.js';

export interface PluginComputer {
  readonly id: string;
  readonly name: string;
  readonly status: PluginStatus | null;
  readonly reachable: boolean;
}

export interface PluginLinksService {
  readonly computers: (
    plugin: string,
  ) => Stream.Stream<ReadonlyArray<PluginComputer>>;
  readonly protocol: (
    plugin: string,
    computer: string,
  ) => Layer.Layer<RpcClient.Protocol>;
}

export class PluginLinks extends Context.Service<
  PluginLinks,
  PluginLinksService
>()('@kestack/connect/PluginLinks') {}

export const computersOf = <Rpcs extends Rpc.Any>(
  of: PluginContract<Rpcs>,
): Effect.Effect<
  Stream.Stream<ReadonlyArray<PluginComputer>>,
  never,
  PluginLinks
> => Effect.map(PluginLinks, (links) => links.computers(of.name));

export const clientOf = <Rpcs extends Rpc.Any>(
  of: PluginContract<Rpcs>,
  computer: string,
): Effect.Effect<
  RpcClient.FromGroup<RpcGroup.RpcGroup<Rpcs>>,
  never,
  PluginLinks | Scope.Scope
> =>
  Effect.gen(function* () {
    const links = yield* PluginLinks;
    const protocol = yield* Layer.build(links.protocol(of.name, computer));
    return yield* RpcClient.make(of.api).pipe(Effect.provideContext(protocol));
  });
