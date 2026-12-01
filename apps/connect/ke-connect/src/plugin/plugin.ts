import { Context, Data, Effect, type Scope, type Stream } from 'effect';
import type { Tool, Toolkit } from 'effect/ai';
import type { Rpc, RpcGroup } from 'effect/rpc';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { IDBTableSource } from '@kestack/std-toolkit/db/idb';
import type { Directory } from '../server/rpc/host/contract/index.js';

export type PluginTableSource<Name extends string> = IDBTableSource<Name>;

export type PluginTools = Record<string, Tool.Any>;

export class PluginCannotRun extends Data.TaggedError('PluginCannotRun')<{
  readonly why: string;
}> {}

export interface PluginHostService {
  readonly table: <Name extends string>(
    source: PluginTableSource<Name>,
  ) => Effect.Effect<Context.Context<StdTableService<Name>>, PluginCannotRun>;
  readonly starting: (line: string) => Effect.Effect<void>;
  readonly directory: Stream.Stream<Directory>;
  readonly assets: PluginAssets;
}

export interface PluginAssets {
  readonly ref: (file: string) => string;
  readonly list: Effect.Effect<ReadonlyArray<string>>;
}

const encoded = (file: string) =>
  file
    .split('/')
    .filter((part) => part !== '' && part !== '.' && part !== '..')
    .map(encodeURIComponent)
    .join('/');

const withoutFolder = (file: string) =>
  file.replace(/^\.?\/+/, '').replace(/^assets\/+/, '');

export const assetsAt = (
  prefix: string,
  files: () => ReadonlyArray<string>,
): PluginAssets => {
  const refOf = (file: string) =>
    `${prefix.replace(/\/+$/, '')}/${encoded(file)}`;
  return {
    ref: (file) => refOf(withoutFolder(file)),
    list: Effect.sync(() => files().map(refOf)),
  };
};

export class PluginHost extends Context.Service<
  PluginHost,
  PluginHostService
>()('@kestack/connect/PluginHost') {}

export interface PluginContract<
  Rpcs extends Rpc.Any,
  Tools extends PluginTools = never,
> {
  readonly name: string;
  readonly about: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly tools: Toolkit.Toolkit<Tools> | null;
  readonly mcp: boolean;
}

export type PluginHandlers<Rpcs extends Rpc.Any, Tools extends PluginTools> = {
  readonly api: RpcGroup.HandlersFrom<Rpcs>;
} & ([Tools] extends [never]
  ? {}
  : { readonly tools: Toolkit.HandlersFrom<Tools> });

export interface PluginServer<
  Rpcs extends Rpc.Any,
  Tools extends PluginTools = never,
> {
  readonly contract: PluginContract<Rpcs, Tools>;
  readonly make: Effect.Effect<
    PluginHandlers<Rpcs, Tools>,
    unknown,
    PluginHost | Scope.Scope
  >;
}

export type AnyPluginServer = PluginServer<any, any> | PluginServer<any, never>;

const define = <
  Rpcs extends Rpc.Any,
  Tools extends PluginTools = never,
>(definition: {
  readonly name: string;
  readonly about: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly tools?: Toolkit.Toolkit<Tools>;
}): PluginContract<Rpcs, Tools> => ({
  name: definition.name,
  about: definition.about,
  api: definition.api,
  tools: definition.tools ?? null,
  mcp: definition.tools !== undefined,
});

const server = <Rpcs extends Rpc.Any, Tools extends PluginTools, E>(
  contract: PluginContract<Rpcs, Tools>,
  make: Effect.Effect<PluginHandlers<Rpcs, Tools>, E, PluginHost | Scope.Scope>,
): PluginServer<Rpcs, Tools> => ({ contract, make });

const table = <Name extends string>(
  source: PluginTableSource<Name>,
): Effect.Effect<
  Context.Context<StdTableService<Name>>,
  PluginCannotRun,
  PluginHost
> => Effect.flatMap(PluginHost, (host) => host.table(source));

const starting = (line: string): Effect.Effect<void, never, PluginHost> =>
  Effect.flatMap(PluginHost, (host) => host.starting(line));

const directory: Effect.Effect<
  Stream.Stream<Directory>,
  never,
  PluginHost
> = Effect.map(PluginHost, (host) => host.directory);

const assets: Effect.Effect<PluginAssets, never, PluginHost> = Effect.map(
  PluginHost,
  (host) => host.assets,
);

const cannotRun = (why: string) => new PluginCannotRun({ why });

export const whyOf = (error: unknown): string =>
  error instanceof PluginCannotRun
    ? error.why
    : error instanceof Error
      ? error.message
      : String(error);

export const Plugin = {
  define,
  server,
  table,
  starting,
  directory,
  assets,
  cannotRun,
} as const;
