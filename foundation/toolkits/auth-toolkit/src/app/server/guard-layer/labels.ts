import { Option, type Context } from 'effect';
import type { HttpApi, HttpApiGroup } from 'effect/http-api';
import type { Rpc, RpcGroup } from 'effect/rpc';

import {
  httpMiddleware,
  publicHttp,
  publicRpc,
  rpcMiddleware,
  type Label,
} from '../../guard/index.js';
import { sharedNames } from '../callers/index.js';
import type { Guard } from '../contract/index.js';

interface Call {
  readonly name: string;
  readonly middlewares: ReadonlySet<Context.Key<any, any>>;
  readonly label: Option.Option<Label>;
}

const checkCalls = (
  guard: Guard,
  calls: ReadonlyArray<Call>,
  tags: ReadonlyArray<Context.Key<any, any>>,
) => {
  const keys = new Set(tags.map(({ key }) => key));
  const open = guard.callers.thirdParties !== 'none';
  const known = sharedNames(guard);
  for (const { name, middlewares, label } of calls) {
    if (!Array.from(middlewares).some(({ key }) => keys.has(key))) {
      throw new Error(
        `"${name}" has no label. Say who may call it: Authz.public, Authz.ownApps or Authz.thirdParty.`,
      );
    }
    if (!open || Option.isNone(label) || label.value.kind !== 'thirdParty') {
      continue;
    }
    const permission = label.value.permission.name;
    if (!known.has(permission)) {
      throw new Error(
        `"${name}" is shared under "${permission}", which the Guard's thirdParties does not list.`,
      );
    }
  }
};

export const checkRpcLabels = (
  guard: Guard,
  group: RpcGroup.RpcGroup<Rpc.Any>,
): void =>
  checkCalls(
    guard,
    Array.from(
      (group as unknown as RpcGroup.RpcGroup<Rpc.AnyWithProps>).requests,
      ([name, rpc]) => ({
        name,
        middlewares: rpc.middlewares,
        label: rpcMiddleware.get(rpc),
      }),
    ),
    [rpcMiddleware.middleware, publicRpc.middleware],
  );

export const checkHttpLabels = (guard: Guard, api: HttpApi.Top): void =>
  checkCalls(
    guard,
    Object.values(api.groups).flatMap((group: HttpApiGroup.Top) =>
      Object.values(group.endpoints).map((endpoint) => ({
        name: `${group.identifier}.${endpoint.identifier}`,
        middlewares: endpoint.middlewares,
        label: httpMiddleware.get(endpoint),
      })),
    ),
    [httpMiddleware.middleware, publicHttp.middleware],
  );
