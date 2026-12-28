import { Context, Data, Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { HttpApiClient } from 'effect/http-api';
import { MeApi } from './me/contract.ts';

export class ApiError extends Data.TaggedError('ApiError')<{
  readonly message: string;
}> {}

const base = () => import.meta.env.VITE_API_URL.replace(/\/$/, '');

const made = Effect.map(
  Effect.suspend(() => HttpApiClient.make(MeApi, { baseUrl: base() })),
  (client) => ({
    me: client.me.whoami().pipe(
      Effect.catchTag('Unauthenticated', () => Effect.succeed(null)),
      Effect.mapError(
        (error) =>
          new ApiError({
            message:
              'message' in error && typeof error.message === 'string'
                ? error.message
                : String(error),
          }),
      ),
    ),
  }),
);

export class Api extends Context.Service<Api, Effect.Success<typeof made>>()(
  'hybrid/Api',
) {
  static readonly layer = Layer.effect(Api, made).pipe(
    Layer.provide(FetchHttpClient.layer),
  );
}
