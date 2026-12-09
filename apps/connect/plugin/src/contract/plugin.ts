import { Context, Data, Effect, type Scope, Stream } from 'effect';
import type { Tool, Toolkit } from 'effect/ai';
import { type HttpRouter, HttpServerRequest } from 'effect/http';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { Stopped } from '@kestack/kabuki';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type { IDBTableSource } from '@kestack/std-toolkit/db/idb';
import type { Directory } from './host/index.js';
import type { PluginUses } from './package.js';
import { CALLER_HEADER } from './link/index.js';
import type { StatusKind } from './shared/index.js';

export type PluginTableSource<Name extends string> = IDBTableSource<Name>;

export type PluginTools = Record<string, Tool.Any>;

export class PluginCannotRun extends Data.TaggedError('PluginCannotRun')<{
  readonly why: string;
}> {}

export interface ConnectServerHostService {
  readonly table: <Name extends string>(
    source: PluginTableSource<Name>,
  ) => Effect.Effect<Context.Context<StdTableService<Name>>, PluginCannotRun>;
  readonly status: (text: string, kind: StatusKind) => Effect.Effect<void>;
  readonly directory: Stream.Stream<Directory>;
  readonly assets: PluginAssets;
}

export interface PluginAssets {
  readonly ref: (file: string) => string;
  readonly list: Effect.Effect<ReadonlyArray<string>>;
}

export class ConnectServerHost extends Context.Service<
  ConnectServerHost,
  ConnectServerHostService
>()('@kestack/connect/ConnectServerHost') {}

export interface PluginContract<
  Rpcs extends Rpc.Any,
  Tools extends PluginTools = never,
> {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly tools: Toolkit.Toolkit<Tools> | null;
  readonly mcp: boolean;
  readonly uses: PluginUses;
}

export type PluginRoutes = ReadonlyArray<HttpRouter.Route<any, never>>;

export type PluginHandlers<Rpcs extends Rpc.Any, Tools extends PluginTools> = {
  readonly api: RpcGroup.HandlersFrom<Rpcs>;
  readonly http?: PluginRoutes;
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
    ConnectServerHost | Scope.Scope
  >;
}

export type AnyPluginServer = PluginServer<any, any> | PluginServer<any, never>;

const define = <
  Rpcs extends Rpc.Any,
  Tools extends PluginTools = never,
>(definition: {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly api: RpcGroup.RpcGroup<Rpcs>;
  readonly tools?: Toolkit.Toolkit<Tools>;
  readonly uses?: PluginUses;
}): PluginContract<Rpcs, Tools> => ({
  name: definition.name,
  title: definition.title,
  about: definition.about,
  api: definition.api,
  tools: definition.tools ?? null,
  mcp: definition.tools !== undefined,
  uses: definition.uses ?? [],
});

const server = <Rpcs extends Rpc.Any, Tools extends PluginTools, E>(
  contract: PluginContract<Rpcs, Tools>,
  make: Effect.Effect<
    PluginHandlers<Rpcs, Tools>,
    E,
    ConnectServerHost | Scope.Scope
  >,
): PluginServer<Rpcs, Tools> => ({ contract, make });

const table = <Name extends string>(
  source: PluginTableSource<Name>,
): Effect.Effect<
  Context.Context<StdTableService<Name>>,
  PluginCannotRun,
  ConnectServerHost
> => Effect.flatMap(ConnectServerHost, (host) => host.table(source));

const status = (
  text: string,
  kind: StatusKind = 'success',
): Effect.Effect<void, never, ConnectServerHost> =>
  Effect.flatMap(ConnectServerHost, (host) => host.status(text, kind));

const directory: Effect.Effect<
  Stream.Stream<Directory>,
  never,
  ConnectServerHost
> = Effect.map(ConnectServerHost, (host) => host.directory);

const assets: Effect.Effect<PluginAssets, never, ConnectServerHost> =
  Effect.map(ConnectServerHost, (host) => host.assets);

const caller: Effect.Effect<
  string | null,
  never,
  HttpServerRequest.HttpServerRequest
> = Effect.map(
  HttpServerRequest.HttpServerRequest,
  (request) => request.headers[CALLER_HEADER] ?? null,
);

const cannotRun = (why: string) => new PluginCannotRun({ why });

export interface PluginAnswer {
  <A, E, R>(
    asked: Stream.Stream<A, E, R>,
  ): Stream.Stream<A, Exclude<E, Stopped>, R>;
  <A, E, R>(
    asked: Effect.Effect<A, E, R>,
  ): Effect.Effect<A, Exclude<E, Stopped>, R>;
}

const isStopped = (failure: unknown): failure is Stopped =>
  failure instanceof Stopped;

const answer = ((
  asked: Effect.Effect<unknown, unknown> | Stream.Stream<unknown, unknown>,
) =>
  Stream.isStream(asked)
    ? Stream.catchIf(asked, isStopped, Stream.die)
    : Effect.catchIf(asked, isStopped, Effect.die)) as PluginAnswer;

export const Plugin = {
  define,
  server,
  table,
  status,
  directory,
  assets,
  caller,
  cannotRun,
  answer,
} as const;
