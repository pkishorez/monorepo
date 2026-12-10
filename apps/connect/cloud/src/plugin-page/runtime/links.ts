import {
  Data,
  Effect,
  Layer,
  Option,
  Schema,
  type Scope,
  Stream,
} from 'effect';
import { type Rpc, RpcClient, type RpcGroup } from 'effect/rpc';
import { PluginStatus } from '@kestack/connect-protocol/heartbeat';

export const UiComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});

export type UiComputer = typeof UiComputer.Type;

export const Origins = Schema.Record(
  Schema.String,
  Schema.NullOr(Schema.String),
);

export type Origins = typeof Origins.Type;

export const PluginComputers = Schema.Struct({
  online: Schema.Boolean,
  live: Schema.Boolean,
  savedAt: Schema.NullOr(Schema.Finite),
  origins: Origins,
  computers: Schema.Array(UiComputer),
});

export type PluginComputers = typeof PluginComputers.Type;

export interface OwnComputers {
  readonly computers: Stream.Stream<PluginComputers>;
  readonly link: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly showStatus: (computer: string) => Effect.Effect<void>;
}

export const NO_COMPUTERS: PluginComputers = {
  online: false,
  live: false,
  savedAt: null,
  origins: {},
  computers: [],
};

export const NO_LINK = (): Layer.Layer<RpcClient.Protocol> =>
  Layer.effect(RpcClient.Protocol, Effect.die('this page reaches no Computer'));

export const reachableIn = (now: PluginComputers, computer: string) =>
  now.online &&
  now.computers.some(({ id, reachable }) => id === computer && reachable);

export class PluginUnreachable extends Data.TaggedError('PluginUnreachable')<{
  readonly plugin: string;
  readonly computer: string;
}> {}

export type ClientOf<Rpcs extends Rpc.Any> = RpcClient.FromGroup<
  RpcGroup.RpcGroup<Rpcs>
>;

const REACH_WITHIN = '5 seconds';

export const clientAt = <Rpcs extends Rpc.Any>(
  own: OwnComputers,
  contract: { readonly api: RpcGroup.RpcGroup<Rpcs> },
  computer: string,
): Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope> =>
  Effect.gen(function* () {
    const now = yield* own.computers.pipe(
      Stream.runHead,
      Effect.map(Option.getOrNull),
    );
    if (now === null || !reachableIn(now, computer)) return null;
    const protocol = yield* Layer.build(own.link(computer));
    return yield* RpcClient.make(contract.api).pipe(
      Effect.provideContext(protocol),
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: REACH_WITHIN,
      orElse: () => Effect.succeed(null),
    }),
  );
