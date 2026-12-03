import { Context, Effect, Layer } from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import type { ClientOf } from './links.js';

export class InstanceApi extends Context.Service<
  InstanceApi,
  { readonly client: unknown }
>()('@kestack/connect/InstanceApi') {}

export const instanceApi = <Rpcs extends Rpc.Any>(
  contract: { readonly api: RpcGroup.RpcGroup<Rpcs> },
  protocol: Layer.Layer<RpcClient.Protocol>,
): Layer.Layer<InstanceApi> =>
  Layer.effect(
    InstanceApi,
    Effect.map(RpcClient.make(contract.api), (client) =>
      InstanceApi.of({ client }),
    ),
  ).pipe(Layer.provide(protocol));

export const apiOf = <Rpcs extends Rpc.Any>(_contract: {
  readonly api: RpcGroup.RpcGroup<Rpcs>;
}): Effect.Effect<ClientOf<Rpcs>, never, InstanceApi> =>
  Effect.map(InstanceApi, ({ client }) => client as ClientOf<Rpcs>);
