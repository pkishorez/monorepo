import { Effect, Layer, type Context } from 'effect';
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
} from 'effect/http-api';
import type { RpcGroup } from 'effect/rpc';
import { Rpc, RpcMiddleware } from 'effect/rpc';

import {
  Forbidden,
  Policies,
  type Check,
  type HttpId,
  type Principal,
  type RpcId,
} from '../guard/index.js';
import { knowsCaller, type HttpTarget, type RpcTarget } from './label.js';

/** Who a policy lets through: a yes or no about the person calling. */
export type Holds<R = never> = (
  principal: Principal,
) => boolean | Effect.Effect<boolean, never, R>;

type RpcPolicy<Self> = RpcMiddleware.ServiceClass<
  Self,
  string,
  never,
  typeof Forbidden,
  never,
  never,
  false
>;

interface NeedsLabel {
  readonly 'a policy goes on a call after Authz.ownApps or Authz.thirdParty': never;
}

type OnRpc<R, Self> = R extends Rpc.Any
  ? [Extract<Rpc.Middleware<R>, RpcId>] extends [never]
    ? NeedsLabel
    : Rpc.AddMiddleware<R, RpcPolicy<Self>>
  : never;

type OnEndpoint<E, Self> = E extends HttpApiEndpoint.Constraint
  ? [Extract<HttpApiEndpoint.Middleware<E>, HttpId>] extends [never]
    ? NeedsLabel
    : HttpApiEndpoint.AddMiddleware<E, Self & HttpApiMiddleware.AnyId>
  : never;

/** `T`, which only those `Self` lets through may call. */
export type Checked<T, Self> =
  T extends RpcGroup.RpcGroup<infer Rpcs>
    ? [Extract<OnRpc<Rpcs, Self>, NeedsLabel>] extends [never]
      ? RpcGroup.RpcGroup<Extract<OnRpc<Rpcs, Self>, Rpc.Any>>
      : NeedsLabel
    : T extends Rpc.Any
      ? OnRpc<T, Self>
      : T extends HttpApiGroup.HttpApiGroup<
            infer Id,
            infer Endpoints,
            infer TopLevel
          >
        ? [Extract<OnEndpoint<Endpoints, Self>, NeedsLabel>] extends [never]
          ? HttpApiGroup.HttpApiGroup<
              Id,
              Extract<OnEndpoint<Endpoints, Self>, HttpApiEndpoint.Constraint>,
              TopLevel
            >
          : NeedsLabel
        : T extends HttpApiEndpoint.Constraint
          ? OnEndpoint<T, Self>
          : never;

interface PolicyMeta {
  readonly '~effect/rpc/RpcMiddleware': {
    readonly error: typeof Forbidden;
    readonly provides: never;
    readonly requires: never;
    readonly clientError: never;
  };
  readonly '~effect/http-api/HttpApiMiddleware': {
    readonly error: typeof Forbidden;
    readonly provides: never;
    readonly requires: never;
    readonly clientError: never;
    readonly requiredForClient: false;
  };
}

/** A rule about people that the contract names and the server decides. */
export interface PolicyClass<Self, Name extends string> {
  new (_: never): PolicyMeta & { readonly policy: Name };
  /** Puts the policy on a call, an endpoint or a group of them, on top of its label. */
  readonly check: <T extends RpcTarget | HttpTarget>(
    target: T,
  ) => Checked<T, Self>;
  /**
   * Who it lets through, given by the server with its handlers.
   *
   * An Effect builds the answer from Services, such as the database.
   */
  readonly layer: <E = never, R = never>(
    holds: Holds | Effect.Effect<Holds, E, R>,
  ) => Layer.Layer<Self, E, R>;
}

const callsOf = (target: RpcTarget | HttpTarget) => {
  if (Rpc.isRpc(target)) return [[target._tag, target] as const];
  if (HttpApiEndpoint.isHttpApiEndpoint(target)) {
    const endpoint = target as HttpApiEndpoint.Top;
    return [[endpoint.identifier, endpoint] as const];
  }
  if (HttpApiGroup.isHttpApiGroup(target)) {
    return Object.entries((target as HttpApiGroup.Top).endpoints);
  }
  return Array.from(
    (target as RpcGroup.RpcGroup<Rpc.AnyWithProps>).requests.entries(),
  );
};

/**
 * Declares a rule about people, such as admins only.
 *
 * The contract holds its name and the `reason` a refused caller reads; the
 * server gives the check with `layer`. It adds to a call's label and never replaces it. A check that needs the
 * call's data goes in the handler.
 */
export const Policy =
  <Self>() =>
  <const Name extends string>(
    name: Name,
    { reason }: { readonly reason: string },
  ): PolicyClass<Self, Name> => {
    const id = `@kestack/auth-toolkit/policy/${name}`;
    const rpc = RpcMiddleware.Service<Self>()(`${id}/rpc`, {
      error: Forbidden,
    });
    const http = HttpApiMiddleware.Service<Self>()(`${id}/http-api`, {
      error: Forbidden,
    });

    const checkOf =
      (holds: Holds): Check =>
      (principal) => {
        const answer = holds(principal);
        return Effect.flatMap(
          Effect.isEffect(answer) ? answer : Effect.succeed(answer),
          (ok) => (ok ? Effect.void : Effect.fail(new Forbidden({ reason }))),
        );
      };

    return class {
      static check(target: RpcTarget | HttpTarget) {
        for (const [call, marked] of callsOf(target)) {
          if (!knowsCaller(marked as Rpc.AnyWithProps)) {
            throw new Error(
              `Authz: "${name}" is on "${call}", which has no Authz.ownApps or Authz.thirdParty yet. The label goes first.`,
            );
          }
        }
        const tag =
          HttpApiEndpoint.isHttpApiEndpoint(target) ||
          HttpApiGroup.isHttpApiGroup(target)
            ? http
            : rpc;
        return (
          target as unknown as {
            middleware: (tag: Context.Key<any, any>) => unknown;
          }
        ).middleware(tag);
      }

      static layer(holds: Holds | Effect.Effect<Holds, unknown, unknown>) {
        const adding = Effect.map(
          Effect.isEffect(holds) ? holds : Effect.succeed(holds),
          (given) => {
            const check = checkOf(given);
            return <A, E, R>(call: Effect.Effect<A, E, R>) =>
              Effect.flatMap(Policies, (others) =>
                Effect.provideService(call, Policies, [...others, check]),
              );
          },
        );
        return Layer.unwrap(
          Effect.map(adding, (add) =>
            Layer.merge(
              Layer.succeed(rpc, ((call: Effect.Effect<any, any, any>) =>
                add(call)) as never),
              Layer.succeed(http, ((call: Effect.Effect<any, any, any>) =>
                add(call)) as never),
            ),
          ),
        );
      }
    } as never;
  };
