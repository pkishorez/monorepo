import { Effect, Layer } from 'effect';
import type { HttpRouter } from 'effect/http';

import { authWorkerIssuer } from '../../shared/index.js';
import type { HttpGuard, Principal, RpcGuard } from '../guard/index.js';
import { httpGuardLayer, rpcGuardLayer } from './guard-layer/index.js';
import {
  checkOptions,
  type AuthOptions,
  type HttpOAuthOptions,
} from './options.js';
import {
  protectedResourceMetadata,
  withChallenge,
} from './protected-resource.js';
import { resolve, resolver, type AuthService } from './verification/index.js';

export type { AuthOptions, AuthService, HttpGuard, RpcGuard };

const targetOf = (options: AuthOptions) => {
  checkOptions(options);
  return {
    url: options.url,
    resource: options.oauth?.resource,
    service: options.service,
  };
};

/**
 * The Guard's server half for Effect RPC: give it with the group's handlers
 * and every guarded call is checked.
 *
 * It asks the Auth Worker at `url` about the call's cookie or Device token.
 * With `oauth` it also accepts Access Tokens for that `resource`.
 */
const rpc = (options: AuthOptions): RpcGuard =>
  rpcGuardLayer(resolver(targetOf(options)));

/**
 * The Guard's server half for Effect HttpApi: give it with the API's handlers
 * and every guarded endpoint is checked.
 *
 * It asks the Auth Worker at `url` about the call's cookie or Device token.
 * With `oauth` it is a Resource Server: it also accepts Access Tokens, serves
 * the Protected Resource Metadata, and answers a 401 or 403 with the challenge
 * an MCP client follows.
 */
function http(options: {
  readonly url: string;
  readonly oauth: HttpOAuthOptions;
  readonly service?: AuthOptions['service'];
}): HttpGuard<HttpRouter.HttpRouter>;
function http(options: {
  readonly url: string;
  readonly oauth?: undefined;
  readonly service?: AuthOptions['service'];
}): HttpGuard;
function http(
  options: AuthOptions<HttpOAuthOptions>,
): HttpGuard<HttpRouter.HttpRouter> {
  const { oauth } = options;
  const guard = httpGuardLayer(resolver(targetOf(options)), {
    challenge:
      oauth === undefined
        ? undefined
        : (response, scopes) => withChallenge(response, oauth.resource, scopes),
  });
  return oauth === undefined
    ? guard
    : Layer.merge(
        guard,
        protectedResourceMetadata({
          resource: oauth.resource,
          issuer: authWorkerIssuer(options.url),
          scopes: oauth.scopes ?? [],
        }),
      );
}

/**
 * The Guard's server half, one per protocol: `auth.rpc` for Effect RPC,
 * `auth.http` for Effect HttpApi.
 *
 * The browser environment's is `fakeGuard` from `fake`.
 */
export const auth = { rpc, http };

/**
 * The Guard's server half for Effect RPC calls whose caller was found out
 * before they arrived, such as over a socket verified at its upgrade: `caller`
 * says who, at each call (null for nobody); its failure fails the call
 * Unavailable.
 *
 * Asks no one; `expect-user` and the policies still apply.
 */
export const authAs = (
  caller: Effect.Effect<Principal | null, unknown>,
): RpcGuard =>
  rpcGuardLayer(() =>
    Effect.map(caller, (principal) =>
      principal === null ? null : { principal, refreshedCookies: [] },
    ),
  );

/**
 * Who `request` is from, for code outside Effect's servers: a raw WebSocket
 * upgrade, a plain fetch handler.
 *
 * Resolves null for nobody; rejects when the Auth Worker could not be asked.
 */
export const verify = async (
  request: Request,
  options: AuthOptions,
): Promise<Principal | null> =>
  (await resolve(targetOf(options), request))?.principal ?? null;
