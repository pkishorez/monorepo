import { Context, Option } from 'effect';
import {
  HttpApiEndpoint,
  HttpApiGroup,
  type HttpApiMiddleware,
} from 'effect/http-api';
import { Rpc, RpcGroup, type RpcMiddleware } from 'effect/rpc';
import type { Tool } from 'effect/ai';

import {
  httpMiddleware,
  publicHttp,
  publicRpc,
  rpcMiddleware,
  ToolPermission,
  User,
  type HttpId,
  type Label,
  type Permission,
  type PublicHttpId,
  type PublicRpcId,
  type RpcId,
} from '../guard/index.js';

export type RpcTarget = Rpc.Any | RpcGroup.Any;
export type HttpTarget = HttpApiEndpoint.Constraint | HttpApiGroup.Constraint;

type LabelRpc<R, M extends RpcMiddleware.AnyService> = R extends Rpc.Any
  ? [Extract<Rpc.Middleware<R>, RpcId | PublicRpcId>] extends [never]
    ? Rpc.AddMiddleware<R, M>
    : R
  : never;

type LabelEndpoint<
  E,
  M extends HttpApiMiddleware.AnyId,
> = E extends HttpApiEndpoint.Constraint
  ? [Extract<HttpApiEndpoint.Middleware<E>, HttpId | PublicHttpId>] extends [
      never,
    ]
    ? HttpApiEndpoint.AddMiddleware<E, M>
    : E
  : never;

type LabelledWith<
  T,
  M extends RpcMiddleware.AnyService,
  H extends HttpApiMiddleware.AnyId,
> =
  T extends RpcGroup.RpcGroup<infer Rpcs>
    ? RpcGroup.RpcGroup<LabelRpc<Rpcs, M>>
    : T extends Rpc.Any
      ? LabelRpc<T, M>
      : T extends HttpApiGroup.HttpApiGroup<
            infer Id,
            infer Endpoints,
            infer TopLevel
          >
        ? HttpApiGroup.HttpApiGroup<Id, LabelEndpoint<Endpoints, H>, TopLevel>
        : T extends HttpApiEndpoint.Constraint
          ? LabelEndpoint<T, H>
          : never;

/** `T` open to a signed-in caller; in a group, each call without a label of its own. */
export type Labelled<T> = LabelledWith<
  T,
  (typeof rpcMiddleware)['middleware'],
  HttpId & HttpApiMiddleware.AnyId
>;

/** `T` open to anyone. */
export type Public<T> = LabelledWith<
  T,
  (typeof publicRpc)['middleware'],
  PublicHttpId & HttpApiMiddleware.AnyId
>;

/** An MCP tool shared under a permission: its handler may read `Authz.User`. */
export type ThirdPartyTool<T> =
  T extends Tool.Tool<
    infer Name,
    infer Config,
    infer Requirements,
    infer Execution
  >
    ? Tool.Tool<Name, Config, Requirements | User, Execution>
    : never;

interface Marked {
  readonly middlewares: ReadonlySet<Context.Key<any, any>>;
}

const has = (target: Marked, tag: Context.Key<any, any>) =>
  Array.from(target.middlewares).some(({ key }) => key === tag.key);

const isLabelled = (target: Marked) =>
  [
    rpcMiddleware.middleware,
    publicRpc.middleware,
    httpMiddleware.middleware,
    publicHttp.middleware,
  ].some((tag) => has(target, tag));

export const knowsCaller = (target: Marked) =>
  has(target, rpcMiddleware.middleware) ||
  has(target, httpMiddleware.middleware);

const labelledTwice = (name: string) =>
  new Error(`Authz: "${name}" already has a label, and a call has only one.`);

export const isTool = (target: object): target is Tool.Any =>
  '~effect/ai/Tool' in target;

export const labelled =
  (label: Label) =>
  (target: RpcTarget | HttpTarget): unknown => {
    if (Rpc.isRpc(target)) {
      if (isLabelled(target)) throw labelledTwice(target._tag);
      return rpcMiddleware.with(label)(target as Rpc.Any);
    }
    if (HttpApiEndpoint.isHttpApiEndpoint(target)) {
      const endpoint = target as HttpApiEndpoint.Top;
      if (isLabelled(endpoint)) throw labelledTwice(endpoint.identifier);
      return httpMiddleware.with(label)(endpoint);
    }
    if (HttpApiGroup.isHttpApiGroup(target)) {
      const group = target as HttpApiGroup.Top;
      const [first, ...rest] = Object.values(group.endpoints).map((endpoint) =>
        isLabelled(endpoint)
          ? endpoint
          : (httpMiddleware.with(label)(endpoint) as HttpApiEndpoint.Top),
      );
      const empty = HttpApiGroup.make(group.identifier, {
        topLevel: group.topLevel,
      }).annotateMerge(group.annotations);
      return first === undefined ? empty : empty.add(first, ...rest);
    }
    const group = target as RpcGroup.RpcGroup<Rpc.AnyWithProps>;
    return RpcGroup.make(
      ...Array.from(group.requests.values(), (rpc) =>
        isLabelled(rpc) ? rpc : (rpcMiddleware.with(label)(rpc) as Rpc.Any),
      ),
    ).annotateMerge(group.annotations);
  };

export const openToAll = (
  target: Rpc.Any | HttpApiEndpoint.Constraint,
): unknown => {
  if (HttpApiEndpoint.isHttpApiEndpoint(target)) {
    const endpoint = target as HttpApiEndpoint.Top;
    if (isLabelled(endpoint)) throw labelledTwice(endpoint.identifier);
    return publicHttp.with()(endpoint);
  }
  if (!Rpc.isRpc(target)) {
    throw new Error(
      'Authz.public goes on a single call, never on a group: a call added to the group later would be open to anyone.',
    );
  }
  if (isLabelled(target)) throw labelledTwice(target._tag);
  return publicRpc.with()(target as Rpc.Any);
};

export const thirdPartyTool = (
  permission: Permission,
  tool: Tool.Any,
): unknown => {
  if (Option.isSome(Context.getOption(tool.annotations, ToolPermission)))
    throw labelledTwice(tool.name);
  return (tool as Tool.Tool<string, any>)
    .annotate(ToolPermission, permission)
    .addDependency(User);
};
