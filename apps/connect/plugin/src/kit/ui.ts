import { Effect, Schema, type Scope, Stream } from 'effect';
import type { Rpc } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import {
  type ClientOf,
  clientAt,
  PluginComputers,
  PluginUnreachable,
  reachableIn,
} from './links.js';
import type { PluginContract, PluginTools } from '../contract/index.js';
import { ConnectUiHost } from './host.js';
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

const computers = {
  schema: Schema.NullOr(PluginComputers),
  initial: null,
};

const readComputers = (_contract: AnyContract) => ({
  read: ({
    set,
  }: {
    readonly set: (computers: PluginComputers) => Effect.Effect<void>;
  }) =>
    Effect.flatMap(ConnectUiHost, (ui) => Stream.runForEach(ui.computers, set)),
});

const gate =
  (_contract: AnyContract) =>
  ({ key }: { readonly key: string }) =>
    Stream.unwrap(
      Effect.map(ConnectUiHost, (ui) =>
        ui.computers.pipe(
          Stream.map((now) => reachableIn(now, key)),
          Stream.changes,
        ),
      ),
    );

export interface PluginRpc<Rpcs extends Rpc.Any> {
  readonly at: (
    computer: string,
  ) => Effect.Effect<ClientOf<Rpcs> | null, never, Scope.Scope>;
  readonly need: (
    computer: string,
  ) => Effect.Effect<ClientOf<Rpcs>, PluginUnreachable, Scope.Scope>;
}

const rpc = <Rpcs extends Rpc.Any, Tools extends PluginTools>(
  contract: PluginContract<Rpcs, Tools>,
): Effect.Effect<PluginRpc<Rpcs>, never, ConnectUiHost> =>
  Effect.map(ConnectUiHost, (ui) => {
    const at = (computer: string) => clientAt(ui, contract, computer);
    return {
      at,
      need: (computer: string) =>
        Effect.flatMap(at(computer), (client) =>
          client === null
            ? Effect.fail(
                new PluginUnreachable({ plugin: contract.name, computer }),
              )
            : Effect.succeed(client),
        ),
    };
  });

const openStatus = Command.make('status', {
  args: Schema.Struct({ computer: Schema.String }),
  run: ({ computer }) =>
    Effect.flatMap(ConnectUiHost, (ui) => ui.showStatus(computer)),
});

const status = (_contract: AnyContract, computer: string) =>
  openStatus({ computer });

export const PluginUi = {
  define,
  tree,
  route,
  computers,
  readComputers,
  rpc,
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
  Origins,
  PluginComputers,
  PluginUnreachable,
  UiComputer,
} from './links.js';
export type { ClientOf, OwnComputers } from './links.js';

export { ConnectUiHost } from './host.js';
export type { Ask, ConnectUiHostService, Tone } from './host.js';
export type { PageParts, PluginPage } from './page.js';
export type { TreeParts } from './tree.js';
export { PageShell } from './shell/index.js';
export type { PageShellProps } from './shell/index.js';
