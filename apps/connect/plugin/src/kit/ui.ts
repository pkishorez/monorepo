import { Effect, Schema, type Scope, Stream } from 'effect';
import type { Rpc } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import {
  type ClientOf,
  clientAt,
  type InstanceAt,
  PluginInstances,
  PluginUnreachable,
  reachableIn,
} from './links.js';
import type { PluginContract, PluginTools } from '../contract/index.js';
import { ConnectUiHost } from './host.js';
import { apiOf } from './instance.js';
import { define } from './page.js';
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

const readInstances = (_contract: AnyContract) => ({
  read: ({
    set,
  }: {
    readonly set: (instances: PluginInstances) => Effect.Effect<void>;
  }) =>
    Effect.flatMap(ConnectUiHost, (ui) => Stream.runForEach(ui.instances, set)),
});

const gate =
  (_contract: AnyContract) =>
  ({ key }: { readonly key: string }) =>
    Stream.unwrap(
      Effect.map(ConnectUiHost, (ui) =>
        ui.instances.pipe(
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
): Effect.Effect<PluginRpc<Rpcs>, never, ConnectUiHost> =>
  Effect.map(ConnectUiHost, (ui) => {
    const at = (where: InstanceAt) => clientAt(ui, contract, where);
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
  args: Schema.Struct({ computer: Schema.String, name: Schema.String }),
  run: ({ computer, name }) =>
    Effect.flatMap(ConnectUiHost, (ui) => ui.showStatus({ computer, name })),
});

const status = (_contract: AnyContract, at: InstanceAt) =>
  openStatus({ computer: at.computer, name: at.name });

export const PluginUi = {
  define,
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
export type {
  ClientOf,
  InstanceAt,
  OwnInstances,
  PluginLinksService,
} from './links.js';

export { ConnectUiHost } from './host.js';
export { InstanceApi, instanceApi } from './instance.js';
export type { Ask, ConnectUiHostService } from './host.js';
export { HostProvider, whyOf } from './page.js';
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
