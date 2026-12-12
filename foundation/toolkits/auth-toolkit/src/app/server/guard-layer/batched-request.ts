import { Effect } from 'effect';
import { HttpEffect, HttpServerRequest } from 'effect/http';

import type { identify } from './admission.js';
import { appendRefreshedCookies } from './refreshed-cookies.js';

type Verification = ReturnType<typeof identify>;

interface RequestState {
  readonly verifications: Map<string, Verification>;
  refreshedCookies: ReadonlyArray<string>;
}

export const credentialOf = (request: Request) =>
  `${request.headers.get('authorization') ?? ''}\n${request.headers.get('cookie') ?? ''}`;

export const batchedRequests = () => {
  const stateOfRequest = new WeakMap<
    HttpServerRequest.HttpServerRequest,
    RequestState
  >();

  return (http: HttpServerRequest.HttpServerRequest) =>
    Effect.gen(function* () {
      if (http.method !== 'POST') return undefined;
      const known = stateOfRequest.get(http);
      if (known !== undefined) return known;
      const created: RequestState = {
        verifications: new Map(),
        refreshedCookies: [],
      };
      stateOfRequest.set(http, created);
      yield* HttpEffect.appendPreResponseHandler((_request, response) =>
        Effect.succeed(
          appendRefreshedCookies(response, created.refreshedCookies),
        ),
      );
      return created;
    }).pipe(Effect.provideService(HttpServerRequest.HttpServerRequest, http));
};
