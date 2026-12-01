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
import { Command } from '@kestack/kabuki';
import {
  type InstanceAt,
  keyOf,
  PluginInstances,
  PluginLinks,
} from './links.js';
import type { PluginContract, PluginTools } from './plugin.js';

type AnyContract = PluginContract<any, any> | PluginContract<any, never>;

export interface PageRoute {
  readonly _tag: string;
  readonly [field: string]: unknown;
}

export interface PluginRoute {
  readonly _tag: string;
  readonly page?: PageRoute;
}

const path = (contract: AnyContract) => `/plugins/${contract.name}`;

const route = (contract: AnyContract, page?: PageRoute): PluginRoute =>
  page === undefined ? { _tag: contract.name } : { _tag: contract.name, page };

const instances = {
  schema: Schema.NullOr(PluginInstances),
  initial: null,
};

const readInstances = (contract: AnyContract) => ({
  read: ({
    set,
  }: {
    readonly set: (instances: PluginInstances) => Effect.Effect<void>;
  }) =>
    Effect.flatMap(PluginLinks, (links) =>
      Stream.runForEach(links.instances(contract.name), set),
    ),
});

const gate =
  (contract: AnyContract) =>
  ({ key }: { readonly key: string }) =>
    Stream.unwrap(
      Effect.map(PluginLinks, (links) =>
        links.instances(contract.name).pipe(
          Stream.map((now) => reachableIn(now, key)),
          Stream.changes,
        ),
      ),
    );

const reachableIn = (instances: PluginInstances, key: string) =>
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

type ClientOf<Rpcs extends Rpc.Any> = RpcClient.FromGroup<
  RpcGroup.RpcGroup<Rpcs>
>;

export interface PluginRpc<Rpcs extends Rpc.Any> {
  readonly at: (
    at: InstanceAt,
  ) => Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope>;
  readonly need: (
    at: InstanceAt,
  ) => Effect.Effect<ClientOf<Rpcs>, PluginUnreachable, Scope.Scope>;
}

const REACH_WITHIN = '5 seconds';

const rpc = <Rpcs extends Rpc.Any, Tools extends PluginTools>(
  contract: PluginContract<Rpcs, Tools>,
): Effect.Effect<PluginRpc<Rpcs>, never, PluginLinks> =>
  Effect.map(PluginLinks, (links) => {
    const at = (at: InstanceAt) =>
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
    return {
      at,
      need: (where: InstanceAt) =>
        Effect.flatMap(at(where), (client) =>
          client === null
            ? Effect.fail(
                new PluginUnreachable({ plugin: contract.name, at: where }),
              )
            : Effect.succeed(client),
        ),
    };
  });

const home = Command.make('home', {
  run: () => Effect.flatMap(PluginLinks, (links) => links.home),
});

const openStatus = Command.make('status', {
  args: Schema.Struct({
    plugin: Schema.String,
    computer: Schema.String,
    name: Schema.String,
  }),
  run: ({ plugin, computer, name }) =>
    Effect.flatMap(PluginLinks, (links) =>
      links.status(plugin, { computer, name }),
    ),
});

export interface PluginUiParts {
  readonly title: string;
  readonly icon: unknown;
  readonly page: unknown;
  readonly live: unknown;
  readonly View: unknown;
  readonly replicas?: ReadonlyArray<unknown>;
  readonly empty?: unknown;
}

export type PluginUiOf<Parts extends PluginUiParts = PluginUiParts> = Parts & {
  readonly name: string;
};

const status = (contract: AnyContract, at: InstanceAt) =>
  openStatus({ plugin: contract.name, computer: at.computer, name: at.name });

const make = <const Parts extends PluginUiParts>(
  contract: AnyContract,
  ui: Parts,
): PluginUiOf<Parts> => ({ ...ui, name: contract.name });

export const PluginUi = {
  make,
  path,
  route,
  instances,
  readInstances,
  rpc,
  gate,
  home,
  status,
} as const;

export { resolveAsset, resolveAssets } from '../http/link/contract/index.js';

export { PluginStatus } from '../server/rpc/heartbeat/contract/index.js';

export {
  atOf,
  FlatInstance,
  flatOf,
  keyOf,
  Origins,
  PluginInstances,
  PluginLinks,
  UiComputer,
  UiInstance,
} from './links.js';
export type { InstanceAt, PluginLinksService } from './links.js';
