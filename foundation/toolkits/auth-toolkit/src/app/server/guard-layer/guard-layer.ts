import { Effect, Layer, Option } from 'effect';
import {
  HttpEffect,
  HttpServerRequest,
  type HttpServerResponse,
} from 'effect/http';

import {
  httpMiddleware,
  publicHttp,
  publicRpc,
  rpcMiddleware,
  type HttpId,
  type Label,
  type PublicHttpId,
  type PublicRpcId,
  type RpcId,
} from '../../guard/index.js';
import type { Guard, Resolution } from '../contract/index.js';
import {
  admit,
  checkPolicies,
  identify,
  labelOf,
  permissionRefusal,
} from './admission.js';
import { sharedNames } from '../callers/index.js';
import { batchedRequests } from './batched-request.js';
import { appendRefreshedCookies } from './refreshed-cookies.js';
import { credentialOf, requestOf } from './request.js';

export const publicRpcLayer: Layer.Layer<PublicRpcId> = publicRpc.layer(
  () => Effect.void,
);

export const rpcGuardLayer = (
  guard: Guard,
): Layer.Layer<RpcId | PublicRpcId> => {
  const stateOf = batchedRequests();

  return Layer.merge(
    publicRpcLayer,
    rpcMiddleware.layer<never, never>(({ headers, rpc, value }) =>
      Effect.gen(function* () {
        const label = labelOf(value);
        const attributes = {
          'rpc.method': rpc._tag,
          'auth.label': label.kind,
        };
        const http = Option.getOrUndefined(
          yield* Effect.serviceOption(HttpServerRequest.HttpServerRequest),
        );
        const request = requestOf(headers, http?.headers);
        const verification = identify(guard, request, attributes);
        const state = http && (yield* stateOf(http));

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

        const principal = yield* admit(guard, resolved, request, label);
        yield* checkPolicies(principal, attributes);
        return principal;
      }),
    ),
  );
};

export type Challenge = (
  response: HttpServerResponse.HttpServerResponse,
  permission: string,
) => HttpServerResponse.HttpServerResponse;

const appendToResponse = (
  change: (
    response: HttpServerResponse.HttpServerResponse,
  ) => HttpServerResponse.HttpServerResponse,
) =>
  HttpEffect.appendPreResponseHandler((_request, response) =>
    Effect.succeed(change(response)),
  );

const mayAsk = (
  guard: Guard,
  resolved: Resolution | null,
  label: Label,
): label is Extract<Label, { kind: 'thirdParty' }> =>
  label.kind === 'thirdParty' &&
  sharedNames(guard).has(label.permission.name) &&
  (resolved === null ||
    permissionRefusal(sharedNames(guard), resolved.principal, label) !== null);

export const httpGuardLayer = (
  guard: Guard,
  challenge: Challenge,
): Layer.Layer<HttpId | PublicHttpId> =>
  Layer.merge(
    publicHttp.layer(() => Effect.void),
    httpMiddleware.layer<never, never>(({ endpoint, request: http, value }) =>
      Effect.gen(function* () {
        const label = labelOf(value);
        const attributes = {
          'http.endpoint': endpoint.identifier,
          'auth.label': label.kind,
        };
        const request = requestOf(http.headers);
        const resolved = yield* identify(guard, request, attributes);

        if (mayAsk(guard, resolved, label)) {
          yield* appendToResponse((response) =>
            challenge(response, label.permission.name),
          );
        }
        if (resolved !== null && resolved.refreshedCookies.length > 0) {
          yield* appendToResponse((response) =>
            appendRefreshedCookies(response, resolved.refreshedCookies),
          );
        }

        const principal = yield* admit(guard, resolved, request, label);
        yield* checkPolicies(principal, attributes);
        return principal;
      }),
    ),
  );
