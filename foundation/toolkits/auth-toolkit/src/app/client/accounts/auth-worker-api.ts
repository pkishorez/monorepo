import { Effect, Schema } from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  type HttpClientResponse,
} from 'effect/http';
import { AuthWorkerRejected, AuthWorkerUnavailable } from './accounts.js';
import { authWorkerApiUrl } from '../../../shared/index.js';

export type AuthWorkerFailure = AuthWorkerUnavailable | AuthWorkerRejected;

interface Options {
  readonly userAgent?: string;
  readonly credentials?: RequestCredentials;
}

interface Call {
  readonly bearer?: string;
  readonly accept?: ReadonlyArray<number>;
}

const PATIENCE = '15 seconds';

const Refusal = Schema.Struct({
  message: Schema.optionalKey(Schema.String),
  code: Schema.optionalKey(Schema.String),
});

const withoutSpanHeadersAcrossOrigins = Effect.provideService(
  HttpClient.TracerPropagationEnabled,
  false,
);

export const authWorkerApi = (url: string, options: Options = {}) =>
  Effect.map(HttpClient.HttpClient, (client) => {
    const init: RequestInit = options.credentials
      ? { credentials: options.credentials }
      : {};

    const rejected = (response: HttpClientResponse.HttpClientResponse) =>
      response.json.pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(Refusal)),
        Effect.orElseSucceed((): typeof Refusal.Type => ({})),
        Effect.flatMap(({ message, code }) =>
          Effect.fail(
            new AuthWorkerRejected({
              url,
              status: response.status,
              ...(message ? { reason: message } : {}),
              ...(code ? { code } : {}),
            }),
          ),
        ),
      );

    const send = <A, I>(
      request: HttpClientRequest.HttpClientRequest,
      schema: Schema.Codec<A, I, never, never>,
      { bearer, accept = [] }: Call,
    ): Effect.Effect<A, AuthWorkerFailure> =>
      client
        .execute(
          request.pipe(
            options.userAgent
              ? HttpClientRequest.setHeader('user-agent', options.userAgent)
              : (same) => same,
            bearer ? HttpClientRequest.bearerToken(bearer) : (same) => same,
          ),
        )
        .pipe(
          Effect.provideService(FetchHttpClient.RequestInit, init),
          withoutSpanHeadersAcrossOrigins,
          Effect.catchTag('HttpClientError', () =>
            Effect.fail(
              new AuthWorkerUnavailable({ url, kind: 'unreachable' }),
            ),
          ),
          Effect.flatMap((response): Effect.Effect<A, AuthWorkerFailure> => {
            const ok =
              (response.status >= 200 && response.status < 300) ||
              accept.includes(response.status);
            if (ok) {
              return response.json.pipe(
                Effect.flatMap(Schema.decodeUnknownEffect(schema)),
                Effect.mapError(
                  () => new AuthWorkerUnavailable({ url, kind: 'unreadable' }),
                ),
              );
            }
            return response.status >= 500
              ? Effect.fail(
                  new AuthWorkerUnavailable({
                    url,
                    kind: 'server-error',
                    status: response.status,
                  }),
                )
              : rejected(response);
          }),
          Effect.timeoutOrElse({
            duration: PATIENCE,
            orElse: () =>
              Effect.fail(
                new AuthWorkerUnavailable({ url, kind: 'unreachable' }),
              ),
          }),
        );

    return {
      get: <A, I>(
        path: string,
        schema: Schema.Codec<A, I, never, never>,
        call: Call = {},
      ) =>
        send(HttpClientRequest.get(authWorkerApiUrl(url, path)), schema, call),
      post: <A, I>(
        path: string,
        body: unknown,
        schema: Schema.Codec<A, I, never, never>,
        call: Call = {},
      ) =>
        send(
          HttpClientRequest.post(authWorkerApiUrl(url, path)).pipe(
            HttpClientRequest.bodyJsonUnsafe(body),
          ),
          schema,
          call,
        ),
    };
  });

export type AuthWorkerApi = Effect.Success<ReturnType<typeof authWorkerApi>>;
