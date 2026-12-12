import { Effect, Option } from 'effect';
import {
  HttpEffect,
  HttpServerRequest,
  type HttpServerResponse,
} from 'effect/http';

import {
  httpMiddleware,
  rpcMiddleware,
  type HttpGuard,
  type RpcGuard,
} from '../../guard/index.js';
import type { Resolution, Resolve } from '../contract/index.js';
import { admit, identify, requestOf } from './admission.js';
import { appendRefreshedCookies } from './refreshed-cookies.js';
import { batchedRequests, credentialOf } from './batched-request.js';

interface HttpGuardOptions {
  readonly challenge?:
    | ((
        response: HttpServerResponse.HttpServerResponse,
        scopes: ReadonlyArray<string> | undefined,
      ) => HttpServerResponse.HttpServerResponse)
    | undefined;
}

export const rpcGuardLayer = (resolve: Resolve): RpcGuard => {
  const stateOf = batchedRequests();

  return rpcMiddleware.layer<never, never>(({ headers, rpc, value: policy }) =>
    Effect.gen(function* () {
      const request = requestOf(headers);
      const attributes = {
        'rpc.method': rpc._tag,
        'auth.policy.present': Option.isSome(policy),
      };
      const verification = identify(resolve, request, attributes);
      const http = yield* Effect.serviceOption(
        HttpServerRequest.HttpServerRequest,
      );
      const state = Option.isSome(http)
        ? yield* stateOf(http.value)
        : undefined;

      let resolved: Resolution | null;
      if (state === undefined) {
        resolved = yield* verification;
      } else {
        const credential = credentialOf(request);
        let shared = state.verifications.get(credential);
        if (shared === undefined) {
          shared = Effect.runSync(Effect.cached(verification));
          state.verifications.set(credential, shared);
        }
        resolved = yield* shared;
        if (resolved !== null && resolved.refreshedCookies.length > 0) {
          state.refreshedCookies = resolved.refreshedCookies;
        }
      }

      return yield* admit(resolved, request, policy, {
        'rpc.method': rpc._tag,
      });
    }),
  );
};

export const httpGuardLayer = (
  resolve: Resolve,
  { challenge }: HttpGuardOptions = {},
): HttpGuard =>
  httpMiddleware.layer<never, never>(
    ({ endpoint, request: http, value: policy }) =>
      Effect.gen(function* () {
        if (challenge !== undefined) {
          const scopes = Option.getOrUndefined(policy)?.scopes;
          yield* HttpEffect.appendPreResponseHandler((_request, response) =>
            Effect.succeed(challenge(response, scopes)),
          );
        }

        const request = requestOf(http.headers);
        const resolved = yield* identify(resolve, request, {
          'http.endpoint': endpoint.identifier,
          'auth.policy.present': Option.isSome(policy),
        });

        if (resolved !== null && resolved.refreshedCookies.length > 0) {
          yield* HttpEffect.appendPreResponseHandler((_request, response) =>
            Effect.succeed(
              appendRefreshedCookies(response, resolved.refreshedCookies),
            ),
          );
        }

        return yield* admit(resolved, request, policy, {
          'http.endpoint': endpoint.identifier,
        });
      }),
  );
