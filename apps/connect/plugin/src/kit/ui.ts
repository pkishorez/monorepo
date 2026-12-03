import { Effect, Schema, type Scope, Stream } from 'effect';
import type { Rpc } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import {
  type ClientOf,
  clientAt,
  type InstanceAt,
  PluginInstances,
  PluginLinks,
  PluginUnreachable,
  reachableIn,
} from './links.js';
import type { PluginContract, PluginTools } from '../contract/index.js';
import { apiOf } from './instance.js';
import { define, hooks } from './page.js';
import { tree } from './tree.js';

type AnyContract = PluginContract<any, any> | PluginContract<any, never>;

export interface PageRoute {
  readonly _tag: string;
  readonly [field: string]: unknown;
}

export interface PluginRoute {
  readonly _tag: string;
  readonly page?: PageRoute;
}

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

export interface PluginRpc<Rpcs extends Rpc.Any> {
  readonly at: (
    at: InstanceAt,
  ) => Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope>;
  readonly need: (
    at: InstanceAt,
  ) => Effect.Effect<ClientOf<Rpcs>, PluginUnreachable, Scope.Scope>;
}

const rpc = <Rpcs extends Rpc.Any, Tools extends PluginTools>(
  contract: PluginContract<Rpcs, Tools>,
): Effect.Effect<PluginRpc<Rpcs>, never, PluginLinks> =>
  Effect.map(PluginLinks, (links) => {
    const at = (where: InstanceAt) => clientAt(links, contract, where);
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

const status = (contract: AnyContract, at: InstanceAt) =>
  openStatus({ plugin: contract.name, computer: at.computer, name: at.name });

export const PluginUi = {
  define,
  hooks,
  tree,
  route,
  instances,
  readInstances,
  rpc,
  api: apiOf,
  gate,
  status,
} as const;

export {
  PluginStatus,
  resolveAsset,
  resolveAssets,
  StatusKind,
  statusLine,
  statusTone,
} from '../contract/index.js';
export type { StatusTone } from '../contract/index.js';

export {
  atOf,
  FlatInstance,
  flatOf,
  keyOf,
  Origins,
  PluginInstances,
  PluginLinks,
  PluginUnreachable,
  UiComputer,
  UiInstance,
} from './links.js';
export type { ClientOf, InstanceAt, PluginLinksService } from './links.js';

export { Host } from './host.js';
export { InstanceApi, instanceApi } from './instance.js';
export type { Ask, HostService } from './host.js';
export { HostProvider, useHost, useLive } from './page.js';
export type {
  AccountHost,
  HostClient,
  HostWires,
  PageHost,
  PageParts,
  PluginPage,
} from './page.js';
export type { TreeParts } from './tree.js';
export {
  SandboxApi,
  SandboxPath,
  SandboxState,
  Theme,
  Tone,
} from '../contract/sandbox-api/index.js';
