import { Effect, Schema } from 'effect';

export class FetchFailed extends Schema.TaggedError<FetchFailed>()(
  'FetchFailed',
  {
    url: Schema.String,
    message: Schema.String,
    missing: Schema.Boolean,
  },
) {}

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export interface FetchOptions {
  readonly headers?: Record<string, string>;
  readonly credentials?: RequestCredentials;
}

export const fetchBytes = (
  url: string,
  options: FetchOptions = {},
): Effect.Effect<Uint8Array, FetchFailed> =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(url, {
          signal,
          ...(options.headers === undefined
            ? {}
            : { headers: options.headers }),
          ...(options.credentials === undefined
            ? {}
            : { credentials: options.credentials }),
        }),
      catch: (cause) =>
        new FetchFailed({
          url,
          message: `could not reach it: ${messageOf(cause)}`,
          missing: false,
        }),
    });
    if (!response.ok)
      return yield* new FetchFailed({
        url,
        message: `the server answered ${response.status}`,
        missing: response.status === 404,
      });
    const body = yield* Effect.tryPromise({
      try: () => response.arrayBuffer(),
      catch: (cause) =>
        new FetchFailed({
          url,
          message: `the download broke off: ${messageOf(cause)}`,
          missing: false,
        }),
    });
    return new Uint8Array(body);
  });
