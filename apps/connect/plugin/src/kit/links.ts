import {
  Context,
  Data,
  Effect,
  Layer,
  Option,
  Schema,
  type Scope,
  Stream,
} from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import { PluginStatus } from '../contract/index.js';
export const UiInstance = Schema.Struct({
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});

export type UiInstance = typeof UiInstance.Type;

export const UiComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
  instances: Schema.Array(UiInstance),
});

export type UiComputer = typeof UiComputer.Type;

export const Origins = Schema.Record(
  Schema.String,
  Schema.NullOr(Schema.String),
);

export type Origins = typeof Origins.Type;

export const PluginInstances = Schema.Struct({
  online: Schema.Boolean,
  live: Schema.Boolean,
  savedAt: Schema.NullOr(Schema.Finite),
  origins: Origins,
  computers: Schema.Array(UiComputer),
});

export type PluginInstances = typeof PluginInstances.Type;

export interface InstanceAt {
  readonly computer: string;
  readonly name: string;
}

export const keyOf = (at: InstanceAt) => `${at.computer}/${at.name}`;

export const atOf = (key: string): InstanceAt => {
  const at = key.lastIndexOf('/');
  return { computer: key.slice(0, at), name: key.slice(at + 1) };
};

export const FlatInstance = Schema.Struct({
  ...UiInstance.fields,
  computer: Schema.String,
  computerName: Schema.String,
});
export type FlatInstance = typeof FlatInstance.Type;

export const flatOf = (
  instances: PluginInstances,
): ReadonlyArray<FlatInstance> =>
  instances.computers.flatMap((computer) =>
    computer.instances.map((instance) => ({
      ...instance,
      computer: computer.id,
      computerName: computer.name,
    })),
  );

export interface PluginLinksService {
  readonly instances: (plugin: string) => Stream.Stream<PluginInstances>;
  readonly protocol: (
    plugin: string,
    at: InstanceAt,
  ) => Layer.Layer<RpcClient.Protocol>;
  readonly status: (plugin: string, at: InstanceAt) => Effect.Effect<void>;
}

export class PluginLinks extends Context.Service<
  PluginLinks,
  PluginLinksService
>()('@kestack/connect/PluginLinks') {}

export const reachableIn = (instances: PluginInstances, key: string) =>
  instances.online &&
  instances.computers.some((computer) =>
    computer.instances.some(
      (instance) =>
        keyOf({ computer: computer.id, name: instance.name }) === key &&
        instance.reachable,
    ),
  );

export class PluginUnreachable extends Data.TaggedError('PluginUnreachable')<{
  readonly plugin: string;
  readonly at: InstanceAt;
}> {}

export type ClientOf<Rpcs extends Rpc.Any> = RpcClient.FromGroup<
  RpcGroup.RpcGroup<Rpcs>
>;

const REACH_WITHIN = '5 seconds';

export const clientAt = <Rpcs extends Rpc.Any>(
  links: PluginLinksService,
  contract: { readonly name: string; readonly api: RpcGroup.RpcGroup<Rpcs> },
  at: InstanceAt,
): Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope> =>
  Effect.gen(function* () {
    const now = yield* links
      .instances(contract.name)
      .pipe(Stream.runHead, Effect.map(Option.getOrNull));
    if (now === null || !reachableIn(now, keyOf(at))) return null;
    const protocol = yield* Layer.build(links.protocol(contract.name, at));
    return yield* RpcClient.make(contract.api).pipe(
      Effect.provideContext(protocol),
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: REACH_WITHIN,
      orElse: () => Effect.succeed(null),
    }),
  );
